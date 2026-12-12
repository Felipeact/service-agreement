import { describe, expect, test, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseTechnicalReportPhotos } from "./technical-report-photos";

const ORG = "11111111-1111-4111-8111-111111111111";
const REPORT = "22222222-2222-4222-8222-222222222222";
const UNIT = "33333333-3333-4333-8333-333333333333";
const PHOTO = "44444444-4444-4444-8444-444444444444";
const KEY = `${ORG}/${REPORT}/${PHOTO}.jpg`;

/** A thenable query chain: every builder method returns the chain, and awaiting it gives `result`. */
function chain(result: unknown) {
  const q: Record<string, unknown> = {};
  for (const name of ["select", "eq", "order", "limit", "insert", "delete"]) q[name] = () => q;
  q.maybeSingle = async () => result;
  q.then = (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve);
  return q;
}

function fake(tables: Record<string, unknown[]>, storage: { upload?: unknown; remove?: ReturnType<typeof vi.fn> } = {}) {
  const remove = storage.remove ?? vi.fn(async () => ({ error: null }));
  const upload = vi.fn(async () => storage.upload ?? { error: null });
  const calls: Record<string, number> = {};
  const client = {
    from: (table: string) => {
      calls[table] = (calls[table] ?? 0) + 1;
      const results = tables[table] ?? [];
      return chain(results[Math.min(calls[table]! - 1, results.length - 1)]);
    },
    storage: { from: () => ({ upload, remove, createSignedUrls: async (paths: string[]) => ({ data: paths.map((path) => ({ path, signedUrl: `https://signed.test/${path}` })) }) }) },
  } as unknown as SupabaseClient;
  return { client, upload, remove };
}

const input = { reportId: REPORT, unitId: UNIT, photoId: PHOTO, caption: "Belt", contentType: "image/jpeg", bytes: new Uint8Array([1, 2, 3]) };

describe("supabaseTechnicalReportPhotos.add", () => {
  test("uploads under the org and report key, records the row after the last position, and returns a signed link", async () => {
    const { client, upload } = fake({
      technical_reports: [{ data: { org_id: ORG }, error: null }],
      technical_report_photos: [{ data: [{ position: 4 }], error: null }, { error: null }],
    });
    const result = await supabaseTechnicalReportPhotos(client).add(input);
    expect(upload).toHaveBeenCalledWith(KEY, input.bytes, { contentType: "image/jpeg", upsert: false });
    expect(result).toMatchObject({ ok: true, photo: { id: PHOTO, unitId: UNIT, position: 5, url: `https://signed.test/${KEY}` } });
  });

  test("removes the uploaded file when the row is refused, and reports the 20-photo limit", async () => {
    const { client, remove } = fake({
      technical_reports: [{ data: { org_id: ORG }, error: null }],
      technical_report_photos: [{ data: [], error: null }, { error: { code: "23514", message: "limit", hint: "photos_limit" } }],
    });
    expect(await supabaseTechnicalReportPhotos(client).add(input)).toEqual({ ok: false, reason: "too_many" });
    expect(remove).toHaveBeenCalledWith([KEY]);
  });

  test("refuses a report it cannot see, a storage refusal, and a bad file, without a row", async () => {
    expect(await supabaseTechnicalReportPhotos(fake({ technical_reports: [{ data: null, error: null }] }).client).add(input)).toEqual({ ok: false, reason: "not_found" });
    const denied = fake({ technical_reports: [{ data: { org_id: ORG }, error: null }] }, { upload: { error: { message: "new row violates row-level security policy", statusCode: "403" } } });
    expect(await supabaseTechnicalReportPhotos(denied.client).add(input)).toEqual({ ok: false, reason: "forbidden" });
    expect(await supabaseTechnicalReportPhotos(fake({}).client).add({ ...input, contentType: "text/html" })).toEqual({ ok: false, reason: "invalid" });
  });
});

describe("supabaseTechnicalReportPhotos.remove", () => {
  test("deletes the row and then the file when no other row uses it", async () => {
    const { client, remove } = fake({ technical_report_photos: [{ data: { storage_path: KEY }, error: null }, { data: [{ id: PHOTO }], error: null }, { count: 0, error: null }] });
    expect(await supabaseTechnicalReportPhotos(client).remove(PHOTO)).toEqual({ ok: true });
    expect(remove).toHaveBeenCalledWith([KEY]);
  });

  test("keeps the file while a correction's row still points at it", async () => {
    const { client, remove } = fake({ technical_report_photos: [{ data: { storage_path: KEY }, error: null }, { data: [{ id: PHOTO }], error: null }, { count: 1, error: null }] });
    expect(await supabaseTechnicalReportPhotos(client).remove(PHOTO)).toEqual({ ok: true });
    expect(remove).not.toHaveBeenCalled();
  });

  test("reports a photo that is gone, and a sent report's lock", async () => {
    expect(await supabaseTechnicalReportPhotos(fake({ technical_report_photos: [{ data: null, error: null }] }).client).remove(PHOTO)).toEqual({ ok: false, reason: "not_found" });
    const locked = fake({ technical_report_photos: [{ data: { storage_path: KEY }, error: null }, { data: null, error: { code: "55000", message: "locked", hint: "report_locked" } }] });
    expect(await supabaseTechnicalReportPhotos(locked.client).remove(PHOTO)).toEqual({ ok: false, reason: "locked" });
  });
});
