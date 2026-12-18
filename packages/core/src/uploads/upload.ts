/** What an uploader may return instead of a bare reference: the reference plus what the chip shows for the file. */
export interface KpUploadedFile {
  /** The reference the server gave the file. It is the form value. */
  readonly id: string;
  /** The name shown on the chip; the chosen file's own name when absent. */
  readonly name?: string | undefined;
  /** The size in bytes shown on the chip; the chosen file's own size when absent. */
  readonly size?: number | undefined;
}

/** Passed to `upload`. */
export interface KpUploadContext {
  /** Aborted when the user cancels or removes the file while it uploads, on a form reset, and when the field goes away. */
  readonly signal: AbortSignal;
  /** Reports how much was sent, as a fraction from 0 to 1. Without calls the chip shows an indeterminate bar. */
  progress(fraction: number): void;
}

/** Passed to `remove`. */
export interface KpUploadRemoveContext {
  /** Aborted when the field goes away before the call finishes. */
  readonly signal: AbortSignal;
}

/**
 * Describes where the files of `<input type="file" kp-file upload="name">` go. One definition is shared by every
 * file field that names it. The form value of such a field is the references the server returned, not the files.
 */
export interface KpUploaderDefinition {
  /** Sends one file; resolves with its reference (a string) or an object with the reference and display details. */
  upload(file: File, context: KpUploadContext): Promise<string | KpUploadedFile>;
  /** Deletes an uploaded file on the server when the user removes its chip. Without it, a removed file is only forgotten. */
  remove?(reference: string, context: KpUploadRemoveContext): Promise<void> | void;
}

/** Identity helper that types an uploader definition. */
export function defineUploader(definition: KpUploaderDefinition): KpUploaderDefinition {
  return definition;
}

const uploaders = new Map<string, KpUploaderDefinition>();
const registrations = new EventTarget();

/**
 * Registers an uploader under a name used by `<input kp-file upload="name">`. Registering a name again replaces
 * the definition; uploads already running keep the one they started with.
 */
export function registerUploader(name: string, definition: KpUploaderDefinition): void {
  uploaders.set(name, definition);
  registrations.dispatchEvent(new CustomEvent<string>('register', { detail: name }));
}

/**
 * Calls `listener` whenever an uploader is registered under `name`, until `signal` aborts. A file field attached
 * before its uploader was registered (`KetPsiUI.use(...)` runs before `.uploader(...)`) uses this to start waiting files.
 */
export function onUploaderRegistered(name: string, listener: () => void, signal: AbortSignal): void {
  registrations.addEventListener(
    'register',
    event => {
      if ((event as CustomEvent<string>).detail === name) listener();
    },
    { signal },
  );
}

/** Returns the uploader registered under `name`. */
export function getUploader(name: string): KpUploaderDefinition | undefined {
  return uploaders.get(name);
}
