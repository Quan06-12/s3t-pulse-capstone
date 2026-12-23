import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { uploadToCloudinary } from '../../lib/cloudinaryUpload';
import { saveCover, signCoverUpload } from '../../lib/dossierApi';
import { getIdToken } from '../../lib/firebase';
import { ApiError } from '../../lib/http';
import { ALLOWED_TYPES, checkFile, checkFileContent, isAllowedType } from '../../lib/uploadGuard';
import { useAuth } from '../../state/authContext';

interface CoverUploadFormProps {
  slug: string;
  onUploaded: (coverUrl: string) => void;
}

// Admin tool: sign (API) -> upload (browser -> Cloudinary, with progress + cancel) -> save (API).
// Shown to every signed-in user; the API answers 403 for non-admins, and that message is shown.
export function CoverUploadForm({ slug, onUploaded }: CoverUploadFormProps) {
  const { user } = useAuth();
  const id = useId();
  const fileId = `${id}-file`;
  const hintId = `${id}-hint`;
  const progressId = `${id}-progress`;

  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const previewRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // On unmount: release the preview object URL and cancel an upload still running.
  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
      abortRef.current?.abort();
    },
    [],
  );

  if (!user) return null;

  function replacePreview(next: string | null) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = next;
    setPreviewUrl(next);
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    const problem = checkFile(file);
    setError(problem);
    replacePreview(file && !problem ? URL.createObjectURL(file) : null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget; // captured before any await
    const file = new FormData(form).get('cover');
    if (!(file instanceof File)) return setError('Choose an image to upload');
    const problem = checkFile(file);
    if (problem || !isAllowedType(file.type)) return setError(problem ?? 'Only JPEG, PNG or WebP images');
    const fake = await checkFileContent(file);
    if (fake) return setError(fake);

    const controller = new AbortController();
    abortRef.current = controller;
    setError(null);
    setBusy(true);
    setProgress(0);
    setStatus('Requesting upload signature…');
    try {
      const token = await getIdToken();
      if (!token) throw new ApiError(401, 'Please sign in again');
      const signed = await signCoverUpload(slug, { type: file.type, size: file.size }, token);
      const uploadedUrl = await uploadToCloudinary(
        file,
        signed,
        (percent) => {
          setProgress(percent);
          setStatus(percent < 100 ? `Uploading ${percent}%` : 'Saving…');
        },
        controller.signal,
      );
      const saved = await saveCover(slug, uploadedUrl, token);
      form.reset();
      replacePreview(null);
      onUploaded(saved);
      setStatus('Cover image updated');
    } catch (err) {
      setStatus('');
      if (err instanceof DOMException && err.name === 'AbortError') setError('Upload cancelled');
      else setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      abortRef.current = null;
      setBusy(false);
    }
  }

  return (
    <details className="cover-admin">
      <summary>Change cover image (admins)</summary>
      <form className="cover-form" onSubmit={handleSubmit} noValidate>
        <fieldset disabled={busy}>
          <div className="field">
            <label htmlFor={fileId}>Cover image</label>
            <input
              id={fileId}
              name="cover"
              type="file"
              accept={ALLOWED_TYPES.join(',')}
              aria-describedby={hintId}
              onChange={handleFileChange}
            />
            <p id={hintId} className="field-hint">
              JPEG, PNG or WebP, up to 5 MB. Uploaded straight to Cloudinary.
            </p>
          </div>
          {previewUrl && <img className="cover-preview" src={previewUrl} alt="Selected image preview" />}
          <button type="submit">{busy ? 'Uploading…' : 'Upload cover'}</button>
        </fieldset>
      </form>

      {busy && (
        <div className="upload-progress">
          <label htmlFor={progressId}>Upload progress</label>
          <progress id={progressId} max={100} value={progress}>
            {progress}%
          </progress>
          <button type="button" className="ghost-button" onClick={() => abortRef.current?.abort()}>
            Cancel upload
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <p className="field-hint" aria-live="polite">
        {status}
      </p>
    </details>
  );
}