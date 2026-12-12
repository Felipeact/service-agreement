import { Document, Image, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { ReportPdfDocument, ReportPdfRenderer, ReportPhotoData } from "@/application/ports";
import { KIND_LABELS, STATUS_LABELS, checklistProgress, formatReportNumber } from "@/domain/technical-reports";
import { renderWithoutLogoOnFailure } from "./logo-fallback";
import { LetterHead, PageFooter, date, styles } from "./pdf-sections";

const RESULT_TEXT = { done: "Done", not_done: "Not done", needs_work: "Needs work", na: "Not applicable" } as const;
const own = StyleSheet.create({
  fact: { flexDirection: "row", paddingVertical: 2 },
  factLabel: { width: 90, color: "#5b6573" },
  item: { flexDirection: "row", paddingVertical: 2, borderBottomWidth: 0.5, borderBottomColor: "#d9dee5" },
  itemText: { flex: 1, paddingRight: 8 },
  itemResult: { width: 90, fontFamily: "Helvetica-Bold" },
  note: { color: "#5b6573", fontSize: 9, marginLeft: 8 },
  photos: { flexDirection: "row", flexWrap: "wrap", marginTop: 8 },
  photo: { width: 160, marginRight: 10, marginBottom: 10 },
  photoImage: { width: 160, height: 120, objectFit: "cover" },
  caption: { fontSize: 8, color: "#5b6573", marginTop: 2 },
});

/** The formats react-pdf can draw; a re-encoded photo is a JPEG, so anything else is left out rather than breaking the file. */
function photoFormat(photo: ReportPhotoData): "jpg" | "png" | null {
  if (photo.contentType === "image/jpeg") return "jpg";
  if (photo.contentType === "image/png") return "png";
  return null;
}

/** A sent report as a Letter-size document: letterhead, the facts, each unit with its checklist and photos, and the sign-off. */
export function TechnicalReportPdf({ document }: { document: ReportPdfDocument }) {
  const { tenant, report, photos, signature } = document;
  const accent = { color: tenant.accent };
  const number = formatReportNumber(report.number);
  return (
    <Document title={`${number} version ${report.version}`} author={tenant.name}>
      <Page size="LETTER" style={styles.page}>
        <LetterHead name={tenant.name} address={tenant.address} phone={tenant.phone} accent={tenant.accent} logo={tenant.logo} />
        <Text style={styles.title}>Service report {number}</Text>
        <View style={styles.meta}>
          <Text style={styles.metaItem}>Version {report.version}</Text>
          <Text style={styles.metaItem}>{KIND_LABELS[report.kind]}</Text>
          <Text style={styles.metaItem}>Work date {report.workDate}</Text>
          <Text style={styles.metaItem}>{STATUS_LABELS[report.status]}</Text>
        </View>

        <View style={{ marginTop: 10 }}>
          <View style={own.fact}><Text style={own.factLabel}>Client</Text><Text>{report.clientName}</Text></View>
          {report.siteAddress && <View style={own.fact}><Text style={own.factLabel}>Site</Text><Text>{report.siteAddress}</Text></View>}
          <View style={own.fact}><Text style={own.factLabel}>Technician</Text><Text>{report.technicianName}</Text></View>
        </View>

        {report.summary !== "" && <Text style={{ marginTop: 12, fontFamily: "Helvetica-Bold" }}>{report.summary}</Text>}
        {report.description !== "" && <Text style={{ marginTop: 6, lineHeight: 1.4 }}>{report.description}</Text>}

        {report.units.map((unit, index) => {
          const progress = checklistProgress(unit.items);
          const shown = photos.filter((photo) => photo.unitId === unit.id && photoFormat(photo));
          return (
            <View key={index}>
              <Text style={[styles.h2, accent]} minPresenceAhead={60}>{[unit.tag, unit.type].filter(Boolean).join(" · ")}</Text>
              {(unit.model || unit.serial) && <Text style={styles.muted}>{[unit.model && `Model ${unit.model}`, unit.serial && `Serial ${unit.serial}`].filter(Boolean).join(" · ")}</Text>}
              {unit.items.length > 0 && <Text style={[styles.muted, { marginBottom: 4 }]}>{progress.answered} of {progress.total} checks answered</Text>}
              {unit.items.map((item, itemIndex) => (
                <View key={itemIndex} wrap={false}>
                  <View style={own.item}>
                    <Text style={own.itemText}>{item.description}</Text>
                    <Text style={own.itemResult}>{item.result ? RESULT_TEXT[item.result] : "Not answered"}</Text>
                  </View>
                  {item.note && <Text style={own.note}>{item.note}</Text>}
                </View>
              ))}
              {shown.length > 0 && (
                <View style={own.photos}>
                  {shown.map((photo) => (
                    <View key={photo.id} style={own.photo} wrap={false}>
                      {/* A react-pdf Image draws into the PDF; it is not an HTML img and has no alt prop. */}
                      {/* eslint-disable-next-line jsx-a11y/alt-text */}
                      <Image src={{ data: Buffer.from(photo.data), format: photoFormat(photo)! }} style={own.photoImage} />
                      {photo.caption !== "" && <Text style={own.caption}>{photo.caption}</Text>}
                    </View>
                  ))}
                </View>
              )}
            </View>
          );
        })}

        {report.recommendedWork.length > 0 && (
          <View>
            <Text style={[styles.h2, accent]} minPresenceAhead={60}>Recommended work</Text>
            {report.recommendedWork.map((line, index) => <Text key={index} style={styles.task}>• {line}</Text>)}
          </View>
        )}

        {report.signoff && (
          <View wrap={false}>
            <Text style={[styles.h2, accent]}>{report.signoff.mode === "on_site" ? "Signed on site" : "Confirmed by the client"}</Text>
            {signature && (
              // A react-pdf Image draws into the PDF; it is not an HTML img and has no alt prop.
              // eslint-disable-next-line jsx-a11y/alt-text
              <Image src={{ data: Buffer.from(signature), format: "png" }} style={{ width: 180, height: 60, objectFit: "contain", marginBottom: 4 }} />
            )}
            <Text>{`${report.signoff.name}${report.signoff.role ? `, ${report.signoff.role}` : ""} · ${date.format(new Date(report.signoff.at))}`}</Text>
          </View>
        )}

        <PageFooter number={`${number} · version ${report.version}`} />
      </Page>
    </Document>
  );
}

/** Draws the PDF. A logo the renderer cannot decode is left out, and the report still goes out. */
export async function renderTechnicalReportPdf(document: ReportPdfDocument): Promise<Uint8Array> {
  return renderWithoutLogoOnFailure({ ...document, tenant: { ...document.tenant } }, document.tenant.logo, (drawn) => renderToBuffer(<TechnicalReportPdf document={drawn} />));
}

export const reactPdfTechnicalReportRenderer: ReportPdfRenderer = { render: renderTechnicalReportPdf };
