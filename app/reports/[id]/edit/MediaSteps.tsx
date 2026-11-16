"use client";

import { useState, type MouseEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Checkbox, Field, Select } from "@/components/form";
import { defectRefs, MARKER_TYPES, PRIORITY_INFO, type MarkerType } from "@/lib/report/derive";
import { newId } from "@/lib/report/prefill";
import { NarrativeField, type StepProps } from "./steps";

const MAX_EDGE = 2000;
const JPEG_QUALITY = 0.82;

// Longest edge 2000 px, JPEG ~0.82, EXIF orientation applied, before anything is uploaded.
async function resize(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("resize_failed"))), "image/jpeg", JPEG_QUALITY));
}

function useUpload() {
  const generateUploadUrl = useMutation(api.photos.generateUploadUrl);
  return async (file: File): Promise<Id<"_storage">> => {
    const blob = await resize(file);
    const res = await fetch(await generateUploadUrl(), { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: blob });
    if (!res.ok) throw new Error(`upload_failed_${res.status}`);
    return ((await res.json()) as { storageId: Id<"_storage"> }).storageId;
  };
}

type Pending = { key: string; file: File; status: "uploading" | "failed"; message?: string };

function errorMessage(err: unknown): string {
  const code = err instanceof ConvexError ? String(err.data) : "";
  if (code === "too_many_photos") return "This report has the maximum number of photos.";
  if (code === "invalid_photo") return "Not a supported image (JPEG, PNG or WebP).";
  return "Upload failed — check your connection.";
}

type PhotoRow = NonNullable<ReturnType<typeof useQuery<typeof api.photos.list>>>["photos"][number];

function PhotoCard({ photo, number, isCover, defectOptions, onMove, first, last }: {
  photo: PhotoRow; number: number; isCover: boolean; defectOptions: { value: string; label: string }[];
  onMove: (by: number) => void; first: boolean; last: boolean;
}) {
  const update = useMutation(api.photos.update);
  const setCover = useMutation(api.photos.setCover);
  const remove = useMutation(api.photos.remove);
  const [location, setLocation] = useState(photo.location);
  const [subject, setSubject] = useState(photo.subject);
  const save = (patch: { location?: string; subject?: string; defectId?: string }) =>
    update({ id: photo._id, location, subject, defectId: photo.defectId, ...patch });
  return (
    <div className="photo-card">
      <div className="photo-thumb">
        {photo.url && <img src={photo.url} alt={subject || `Photo ${number}`} />}
        <span className="photo-no">Photo {String(number).padStart(2, "0")}</span>
        {isCover && <span className="photo-cover">Cover</span>}
      </div>
      <div onBlur={() => (location !== photo.location || subject !== photo.subject) && void save({})}>
        <Field label="Location" value={location} onChange={setLocation} placeholder="North bay, core C1" />
        <Field label="Subject" value={subject} onChange={setSubject} placeholder="What the photo shows" />
      </div>
      <Select label="Finding" value={photo.defectId ?? ""} onChange={(v) => void save({ defectId: v || undefined })} options={defectOptions} />
      <div className="photo-actions">
        <button type="button" className="btn-icon" aria-label={`Move photo ${number} earlier`} disabled={first} onClick={() => onMove(-1)}>↑</button>
        <button type="button" className="btn-icon" aria-label={`Move photo ${number} later`} disabled={last} onClick={() => onMove(1)}>↓</button>
        {!isCover && <button type="button" className="btn btn-ghost" onClick={() => void setCover({ id: photo._id })}>Make cover</button>}
        <button type="button" className="btn btn-ghost btn-danger" onClick={() => window.confirm("Delete this photo?") && void remove({ id: photo._id })}>Delete</button>
      </div>
    </div>
  );
}

export function PhotosStep({ draft, reportId }: StepProps) {
  const id = reportId as Id<"reports">;
  const data = useQuery(api.photos.list, { reportId: id });
  const report = useQuery(api.reports.get, { id: reportId });
  const add = useMutation(api.photos.add);
  const reorder = useMutation(api.photos.reorder);
  const upload = useUpload();
  const [pending, setPending] = useState<Pending[]>([]);
  const refs = defectRefs(draft.defects);
  const defectOptions = [
    { value: "", label: "Context (general site photo)" },
    ...draft.defects.filter((d) => d.title.trim()).map((d) => ({ value: d.id, label: `${refs.get(d.id)} — ${d.title}` })),
  ];

  const send = async (item: Pending) => {
    setPending((p) => p.map((x) => (x.key === item.key ? { ...x, status: "uploading" } : x)));
    try {
      await add({ reportId: id, storageId: await upload(item.file) });
      setPending((p) => p.filter((x) => x.key !== item.key));
    } catch (err) {
      console.error(err);
      setPending((p) => p.map((x) => (x.key === item.key ? { ...x, status: "failed", message: errorMessage(err) } : x)));
    }
  };

  const pick = async (files: FileList | null) => {
    const items = Array.from(files ?? []).map((file) => ({ key: newId(), file, status: "uploading" as const }));
    setPending((p) => [...p, ...items]);
    for (const item of items) await send(item); // one at a time keeps phones responsive
  };

  const photos = data?.photos ?? [];
  const move = (index: number, by: number) => {
    const ids = photos.map((p) => p._id);
    [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
    void reorder({ reportId: id, ids });
  };

  return (
    <>
      <p className="hint">Photos are resized on your device before upload. Their order gives the photo numbers; the first photo linked to a defect is shown on its card.</p>
      <label className="btn btn-blue upload-btn">
        + Add photos
        <input type="file" accept="image/*" multiple hidden onChange={(e) => { void pick(e.target.files); e.target.value = ""; }} />
      </label>
      {pending.length > 0 && (
        <ul className="upload-list">
          {pending.map((p) => (
            <li key={p.key}>
              {p.file.name} — {p.status === "uploading" ? "uploading…" : <span className="error">{p.message} <button type="button" className="btn btn-ghost" onClick={() => void send(p)}>Retry</button></span>}
            </li>
          ))}
        </ul>
      )}
      {data === undefined ? (
        <p className="muted">Loading photos…</p>
      ) : photos.length === 0 ? (
        <p className="muted">No photos yet.</p>
      ) : (
        <div className="photo-grid">
          {photos.map((p, i) => (
            <PhotoCard key={p._id} photo={p} number={i + 1} isCover={report?.coverPhotoId === p._id} defectOptions={defectOptions}
              onMove={(by) => move(i, by)} first={i === 0} last={i === photos.length - 1} />
          ))}
        </div>
      )}
    </>
  );
}

const MARKER_LABELS: Record<MarkerType, string> = {
  defect: "Defect pin",
  drain: "Roof drain",
  core: "Core cut",
  leak: "Interior water entry",
  label: "Text label",
};

export function MapStep(props: StepProps) {
  const { draft, change, reportId } = props;
  const id = reportId as Id<"reports">;
  const data = useQuery(api.photos.list, { reportId: id });
  const setMapImage = useMutation(api.photos.setMapImage);
  const upload = useUpload();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [type, setType] = useState<MarkerType>("defect");
  const [defectId, setDefectId] = useState("");
  const [labelText, setLabelText] = useState("");
  const map = draft.roofMap;
  const refs = defectRefs(draft.defects);
  const defects = draft.defects.filter((d) => d.title.trim());
  const setMap = (patch: Partial<typeof map>) => change("roofMap", { ...map, ...patch });

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      await setMapImage({ reportId: id, storageId: await upload(file) });
    } catch (err) {
      console.error(err);
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const place = (e: MouseEvent<HTMLDivElement>) => {
    if (type === "defect" && !defectId) return setError("Pick the defect to place first.");
    const box = e.currentTarget.getBoundingClientRect();
    const pct = (v: number) => Math.round(Math.min(100, Math.max(0, v)) * 10) / 10;
    setError(null);
    setMap({
      markers: [
        ...map.markers,
        { id: newId(), type, x: pct(((e.clientX - box.left) / box.width) * 100), y: pct(((e.clientY - box.top) / box.height) * 100), defectId: type === "defect" ? defectId : undefined, label: type === "defect" ? "" : labelText },
      ],
    });
  };

  const markerText = (m: (typeof map.markers)[number]) =>
    m.type === "defect" ? refs.get(m.defectId ?? "")?.slice(2) ?? "?" : m.type === "label" ? m.label : m.label || MARKER_LABELS[m.type as MarkerType]?.[0];

  return (
    <>
      <p className="hint">Upload a roof image (satellite screenshot, drawing or photo), then tap it to place markers.</p>
      <label className="btn btn-ghost upload-btn">
        {busy ? "Uploading…" : data?.map ? "Replace roof image" : "+ Upload roof image"}
        <input type="file" accept="image/*" hidden disabled={busy} onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      {error && <p className="error">{error}</p>}
      {data?.map?.url && (
        <>
          <div className="form-grid">
            <Select label="Marker" value={type} onChange={(v) => setType(v as MarkerType)} options={MARKER_TYPES.map((t) => ({ value: t, label: MARKER_LABELS[t] }))} />
            {type === "defect" ? (
              <Select label="Defect" value={defectId} onChange={setDefectId} options={[{ value: "", label: "Choose…" }, ...defects.map((d) => ({ value: d.id, label: `${refs.get(d.id)} — ${d.title}` }))]} />
            ) : (
              <Field label="Label" value={labelText} onChange={setLabelText} placeholder={type === "core" ? "C1 · WET" : type === "leak" ? "L1" : type === "drain" ? "RD-1" : "Expansion joint"} />
            )}
          </div>
          <div className="map-editor" onClick={place} role="presentation">
            <img src={data.map.url} alt="Roof" />
            {map.markers.map((m) => {
              const d = draft.defects.find((x) => x.id === m.defectId);
              return (
                <span key={m.id} className={`map-pin map-pin-${m.type}`} style={{ left: `${m.x}%`, top: `${m.y}%`, background: d ? PRIORITY_INFO[d.priority].color : undefined }}>
                  {markerText(m)}
                </span>
              );
            })}
          </div>
          {map.markers.length > 0 && (
            <ul className="marker-list">
              {map.markers.map((m) => (
                <li key={m.id}>
                  {MARKER_LABELS[m.type as MarkerType]} {markerText(m)}
                  <button type="button" className="btn-icon" aria-label="Remove marker" onClick={() => setMap({ markers: map.markers.filter((x) => x.id !== m.id) })}>×</button>
                </li>
              ))}
            </ul>
          )}
          <Checkbox label="Show north arrow" checked={map.northArrow} onChange={(v) => setMap({ northArrow: v })} />
          <Field label="Caption under the map" value={map.caption} onChange={(v) => setMap({ caption: v })} placeholder="Plan derived from aerial imagery and field dimensions. Not a survey drawing." />
          <NarrativeField {...props} field="mapNote" label="Reading the map (callout)" rows={4} />
        </>
      )}
    </>
  );
}
