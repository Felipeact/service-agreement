import { Document, Image, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { ReportPdfDocument, ReportPhotoData, ReportRecord } from "@/application/ports";
import { KIND_LABELS, formatReportNumber, type ChecklistItem, type ReportUnit } from "@/domain/technical-reports";
import { renderWithoutLogoOnFailure } from "./logo-fallback";
import { logoBox, logoSize, LOGO_BOXES } from "./logo";
import { date } from "./pdf-sections";

/**
 * The field report as a Letter-size "Job Report", laid out after the owner's three templates (SP-12, 2026-12-17): logo and company
 * address on top, the report number and work date, a facts table, the Job Summary (date, technician, asset table, work summary), then by
 * type: a preventive maintenance report lists each unit's Tasks Completed; a diagnostic or other report leads with the full description
 * of work. Recommended work, photos and any sign-off follow. A draft carries a "Draft preview" mark and is never stored.
 */

const INK = "#111827";
const INK_2 = "#6b7280";
const LABEL = "#8a909b";
const HAIRLINE = "#e5e7eb";
const AMBER_INK = "#92400e";
const AMBER_BG = "#fef3c7";
const DRAFT_RED = "#b91c1c";

const RESULT_TEXT = { done: "Done", not_done: "Not done", needs_work: "Needs work", na: "Not applicable" } as const;
const day = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

const s = StyleSheet.create({
  page: { paddingTop: 40, paddingBottom: 56, paddingHorizontal: 44, fontFamily: "Helvetica", fontSize: 9, color: INK },
  draftMark: { position: "absolute", top: 16, left: 44, right: 44, textAlign: "center", fontSize: 8, fontFamily: "Helvetica-Bold", color: DRAFT_RED, letterSpacing: 1 },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  company: { fontSize: 16, fontFamily: "Helvetica-Bold" },
  address: { textAlign: "right", fontSize: 8.5, color: INK, lineHeight: 1.4 },
  titleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginTop: 28, marginBottom: 10 },
  title: { fontSize: 18, fontFamily: "Helvetica-Bold" },
  titleDate: { fontSize: 18, fontFamily: "Helvetica-Bold" },
  version: { fontSize: 8, color: INK_2, marginTop: 2 },
  grid: { flexDirection: "row", flexWrap: "wrap", marginBottom: 4 },
  fact: { width: "25%", paddingRight: 8, marginBottom: 8 },
  label: { fontSize: 7, color: LABEL, textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 2 },
  rule: { borderBottomWidth: 0.75, borderBottomColor: HAIRLINE, marginVertical: 8 },
  h1: { fontSize: 12, fontFamily: "Helvetica-Bold", marginTop: 6, marginBottom: 8 },
  h2: { fontSize: 10, fontFamily: "Helvetica-Bold", marginBottom: 4 },
  half: { width: "50%", paddingRight: 8, marginBottom: 8 },
  tableHead: { flexDirection: "row", borderBottomWidth: 0.75, borderBottomColor: HAIRLINE, paddingBottom: 3, marginBottom: 2 },
  tableRow: { flexDirection: "row", paddingVertical: 4, borderBottomWidth: 0.5, borderBottomColor: HAIRLINE },
  th: { fontSize: 7, color: LABEL, textTransform: "uppercase", letterSpacing: 0.4 },
  summary: { fontFamily: "Helvetica-Bold", marginBottom: 4 },
  paragraph: { marginBottom: 6, lineHeight: 1.4 },
  unitHead: { fontFamily: "Helvetica-Bold", fontSize: 9, backgroundColor: "#f3f4f6", paddingVertical: 4, paddingHorizontal: 6, marginTop: 8 },
  result: { fontFamily: "Helvetica-Bold" },
  needsWork: { color: AMBER_INK },
  workNeeded: { color: AMBER_INK, fontFamily: "Helvetica-Bold" },
  callout: { backgroundColor: AMBER_BG, padding: 8, marginBottom: 4 },
  bullet: { flexDirection: "row", marginBottom: 3 },
  photos: { flexDirection: "row", flexWrap: "wrap", marginTop: 4 },
  photo: { width: "50%", paddingRight: 12, marginBottom: 14 },
  photoImage: { width: "100%", height: 170, objectFit: "cover" },
  caption: { fontSize: 8, marginTop: 4 },
  addedBy: { fontSize: 7.5, color: INK_2, marginTop: 1 },
  footer: { position: "absolute", bottom: 22, left: 44, right: 44, flexDirection: "row", justifyContent: "space-between", fontSize: 7.5, color: INK_2 },
});

/** The formats react-pdf can draw; a re-encoded photo is a JPEG, so anything else is left out rather than breaking the file. */
function photoFormat(photo: ReportPhotoData): "jpg" | "png" | null {
  if (photo.contentType === "image/jpeg") return "jpg";
  if (photo.contentType === "image/png") return "png";
  return null;
}

const dash = (value: string | null | undefined) => (value && value.trim() !== "" ? value : "-");
const unitName = (unit: ReportUnit) => unit.tag || unit.type;
const workDay = (report: ReportRecord) => day.format(new Date(`${report.workDate}T00:00:00Z`));
const paragraphs = (text: string) => text.split(/\n{2,}|\n/).map((line) => line.trim()).filter(Boolean);

function Fact({ label, value, style = s.fact }: { label: string; value: string; style?: typeof s.fact }) {
  return (
    <View style={style}>
      <Text style={s.label}>{label}</Text>
      <Text>{value}</Text>
    </View>
  );
}

function Header({ tenant }: { tenant: ReportPdfDocument["tenant"] }) {
  const size = tenant.logo ? logoSize(tenant.logo) : null;
  return (
    <View style={s.top}>
      {tenant.logo && size && size.width > 0 && size.height > 0
        ? (
          // A react-pdf Image draws into the PDF; it is not an HTML img and has no alt prop.
          // eslint-disable-next-line jsx-a11y/alt-text
          <Image src={{ data: Buffer.from(tenant.logo.bytes), format: tenant.logo.format }} style={logoBox(size.width, size.height, LOGO_BOXES.large)} />
        )
        : <Text style={[s.company, { color: tenant.accent }]}>{tenant.name}</Text>}
      <View style={{ maxWidth: 200 }}>
        {tenant.logo && <Text style={[s.address, { fontFamily: "Helvetica-Bold" }]}>{tenant.name}</Text>}
        {tenant.address && tenant.address.split("\n").map((line, index) => <Text key={index} style={s.address}>{line}</Text>)}
        {tenant.phone && <Text style={s.address}>{tenant.phone}</Text>}
      </View>
    </View>
  );
}

/** The units worked on, as the templates' asset table. */
function AssetTable({ units }: { units: ReportUnit[] }) {
  if (units.length === 0) return null;
  return (
    <View style={{ marginBottom: 8 }}>
      <View style={s.tableHead}>
        <Text style={[s.th, { flex: 1.2 }]}>Asset</Text>
        <Text style={[s.th, { flex: 1.4 }]}>Type</Text>
        <Text style={[s.th, { flex: 1.6 }]}>Model number</Text>
        <Text style={[s.th, { flex: 1.4 }]}>Serial number</Text>
      </View>
      {units.map((unit, index) => (
        <View key={index} style={s.tableRow} wrap={false}>
          <Text style={{ flex: 1.2, paddingRight: 6 }}>{dash(unit.tag)}</Text>
          <Text style={{ flex: 1.4, paddingRight: 6 }}>{dash(unit.type)}</Text>
          <Text style={{ flex: 1.6, paddingRight: 6 }}>{dash(unit.model)}</Text>
          <Text style={{ flex: 1.4 }}>{dash(unit.serial)}</Text>
        </View>
      ))}
    </View>
  );
}

/** One checklist line: the task, its result, and its note, which on a needs-work task says what work is needed. */
function TaskRow({ item }: { item: ChecklistItem }) {
  const needsWork = item.result === "needs_work";
  return (
    <View style={s.tableRow} wrap={false}>
      <Text style={{ flex: 2, paddingRight: 6 }}>{item.description}</Text>
      <Text style={[s.result, { flex: 1, paddingRight: 6 }, needsWork ? s.needsWork : {}]}>{item.result ? RESULT_TEXT[item.result] : "Not answered"}</Text>
      <View style={{ flex: 2.6 }}>
        {needsWork
          ? <Text style={s.workNeeded}>{item.note ? `Work needed: ${item.note}` : "Work needed: not described"}</Text>
          : <Text>{dash(item.note)}</Text>}
      </View>
    </View>
  );
}

/** "Tasks Completed": each unit's checklist under a header line of tag, type, model and serial, as in the maintenance templates. */
function TasksCompleted({ units }: { units: ReportUnit[] }) {
  const withTasks = units.filter((unit) => unit.items.length > 0);
  if (withTasks.length === 0) return null;
  return (
    <View>
      <Text style={s.h1} minPresenceAhead={80}>Tasks Completed</Text>
      {withTasks.map((unit, index) => (
        <View key={index}>
          <Text style={s.unitHead} minPresenceAhead={50}>{[unitName(unit), [unit.type !== unitName(unit) ? unit.type : null, unit.model].filter(Boolean).join(" - "), unit.serial].filter(Boolean).join(" | ")}</Text>
          <View style={[s.tableHead, { marginTop: 4 }]}>
            <Text style={[s.th, { flex: 2 }]}>Task</Text>
            <Text style={[s.th, { flex: 1 }]}>Result</Text>
            <Text style={[s.th, { flex: 2.6 }]}>Notes</Text>
          </View>
          {unit.items.map((item, itemIndex) => <TaskRow key={itemIndex} item={item} />)}
        </View>
      ))}
    </View>
  );
}

/** Every needs-work task in one place, so the client sees what is still to be done without reading every table. */
function NeedsWorkCallout({ units }: { units: ReportUnit[] }) {
  const found = units.flatMap((unit) => unit.items.filter((item) => item.result === "needs_work").map((item) => ({ unit: unitName(unit), item })));
  if (found.length === 0) return null;
  return (
    <View style={s.callout} wrap={false}>
      <Text style={[s.h2, s.needsWork]}>Needs work</Text>
      {found.map((entry, index) => (
        <View key={index} style={s.bullet}>
          <Text style={{ width: 10 }}>•</Text>
          <Text style={{ flex: 1 }}>
            <Text style={{ fontFamily: "Helvetica-Bold" }}>{`${entry.unit}, ${entry.item.description}: `}</Text>
            {entry.item.note ?? "work needed not described"}
          </Text>
        </View>
      ))}
    </View>
  );
}

function Photos({ report, photos }: { report: ReportRecord; photos: ReportPhotoData[] }) {
  const units = new Map(report.units.map((unit) => [unit.id, unitName(unit)]));
  const shown = photos.filter((photo) => photoFormat(photo)).sort((a, b) => a.position - b.position);
  if (shown.length === 0) return null;
  const tile = (photo: ReportPhotoData) => (
    <View key={photo.id} style={s.photo} wrap={false}>
      {/* A react-pdf Image draws into the PDF; it is not an HTML img and has no alt prop. */}
      {/* eslint-disable-next-line jsx-a11y/alt-text */}
      <Image src={{ data: Buffer.from(photo.data), format: photoFormat(photo)! }} style={s.photoImage} />
      <Text style={s.caption}>{[units.get(photo.unitId), photo.caption].filter(Boolean).join(": ")}</Text>
      <Text style={s.addedBy}>{`Added by ${report.technicianName} · ${workDay(report)}`}</Text>
    </View>
  );
  // The heading travels with the first row, so it never sits alone at the foot of a page.
  return (
    <View>
      <View wrap={false}>
        <Text style={s.h1}>Photos</Text>
        <View style={s.photos}>{shown.slice(0, 2).map(tile)}</View>
      </View>
      {shown.length > 2 && <View style={s.photos}>{shown.slice(2).map(tile)}</View>}
    </View>
  );
}

/** A field report as a Job Report, after the owner's maintenance and service templates. */
export function TechnicalReportPdf({ document }: { document: ReportPdfDocument }) {
  const { tenant, report, photos } = document;
  const number = formatReportNumber(report.number);
  const isDraft = report.status === "draft";
  const isMaintenance = report.kind === "preventive_maintenance";
  const description = paragraphs(report.description);
  return (
    <Document title={`Job Report ${number}${report.version > 1 ? ` version ${report.version}` : ""}`} author={tenant.name}>
      <Page size="LETTER" style={s.page}>
        {isDraft && <Text fixed style={s.draftMark}>DRAFT PREVIEW · NOT SENT</Text>}
        <View fixed style={s.footer}>
          <Text>{`${tenant.name} · Job Report #${number}${report.version > 1 ? ` · version ${report.version}` : ""}`}</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
        <Header tenant={tenant} />

        <View style={s.titleRow}>
          <View>
            <Text style={s.title}>{`Job Report #${number}`}</Text>
            {report.version > 1 && <Text style={s.version}>Version {report.version}: corrects version {report.version - 1}</Text>}
          </View>
          <Text style={s.titleDate}>{workDay(report)}</Text>
        </View>

        <View style={s.grid}>
          <Fact label="Type" value={KIND_LABELS[report.kind]} />
          <Fact label="Customer name" value={report.clientName} />
          <Fact label="Property address" value={dash(report.siteAddress)} />
          <Fact label="Agreement" value={dash(report.agreementNumber)} />
        </View>
        <View style={s.rule} />

        <Text style={s.h1}>Job Summary</Text>
        <View style={s.grid}>
          <Fact label="Date performed" value={workDay(report)} style={s.half} />
          <Fact label="Technician(s)" value={report.technicianName} style={s.half} />
        </View>
        <AssetTable units={report.units} />

        <Text style={s.label}>Work summary</Text>
        {report.summary !== "" && <Text style={s.summary}>{report.summary}</Text>}
        {description.map((line, index) => <Text key={index} style={s.paragraph}>{line}</Text>)}
        {report.summary === "" && description.length === 0 && <Text style={{ color: INK_2 }}>No summary written.</Text>}

        <View style={s.rule} />
        <NeedsWorkCallout units={report.units} />
        {isMaintenance ? <TasksCompleted units={report.units} /> : report.units.some((unit) => unit.items.length > 0) && <TasksCompleted units={report.units} />}

        {report.recommendedWork.length > 0 && (
          <View wrap={false}>
            <Text style={s.h1}>Recommended Work</Text>
            {report.recommendedWork.map((line, index) => (
              <View key={index} style={s.bullet}><Text style={{ width: 10 }}>•</Text><Text style={{ flex: 1 }}>{line}</Text></View>
            ))}
          </View>
        )}

        <Photos report={report} photos={photos} />

        {report.signoff && (
          <View wrap={false}>
            <Text style={s.h1}>{report.signoff.mode === "on_site" ? "Signed on site" : "Confirmed by the client"}</Text>
            <Text>{`${report.signoff.name}${report.signoff.role ? `, ${report.signoff.role}` : ""} · ${date.format(new Date(report.signoff.at))}`}</Text>
          </View>
        )}

      </Page>
    </Document>
  );
}

/** Draws the PDF. A logo the renderer cannot decode is left out, and the report still goes out. */
export async function renderTechnicalReportPdf(document: ReportPdfDocument): Promise<Uint8Array> {
  return renderWithoutLogoOnFailure({ ...document, tenant: { ...document.tenant } }, document.tenant.logo, (drawn) => renderToBuffer(<TechnicalReportPdf document={drawn} />));
}

export const reactPdfTechnicalReportRenderer = { render: renderTechnicalReportPdf };
