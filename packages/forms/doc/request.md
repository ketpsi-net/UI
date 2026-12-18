# request.ts
[Source](../src/request.ts) · Package: @ketpsi-net/ui-forms

## Purpose
How the forms runtime calls web APIs: one place to set the base URL, headers and `fetch` for the app, and one function that sends a request and returns the answer or throws a typed error.

## Usage
```ts
configureFormRequests({
  baseUrl: 'https://host/',
  headers: async () => ({ Authorization: `Bearer ${await getToken()}` }),
});
const answer = await formRequest<{ rate: number }>({ url: '/api/rates/EUR' });
```

## API
| Member | Meaning |
|---|---|
| `configureFormRequests({ baseUrl, headers, fetch })` | Merges the options for the whole app and returns those now in force |
| `baseUrl` | Put before relative URLs (a trailing slash is dropped; URLs with a scheme are left alone). Default: none, the page's origin |
| `headers` | Headers for every request, or a function (sync or async) called for each request |
| `fetch` | The `fetch` to use. Default: the browser's |
| `formRequest<T>({ url, method?, body?, signal? })` | Sends the request and returns the JSON answer, the text, or `null` for an empty answer. Throws `KpRequestError` when the status is not ok |
| `KpRequestError` | `status`, `body` (the parsed answer) and `fieldErrors` |
| `KpRequestError.fieldErrors` | Messages by field name from `errors: { name: ['message'] }` (ASP.NET Core's validation problem) or `errors: { name: 'message' }`; a list is joined with a space, a leading `$.` is dropped and the first letter is lowercased |

## Behavior
- The method defaults to `GET`; no body is sent for `GET` or `HEAD`.
- The body is JSON (`Content-Type: application/json`). An object that holds a `File` or `Blob` goes as `multipart/form-data` instead (lists become repeated parts, objects JSON text, `null` is skipped).
- `Accept: application/json` is set unless the headers already have `Accept`.
- The error message is the problem's `detail`, else its `title`, else a short text answer, else the status and status text.

## Decisions and why
- **Set once for the app.** A token or a base URL belongs to the app, not to each form, so forms write relative URLs.
- **Headers may be a function**, so a token is read for each request instead of being fixed at start-up.
- **An injectable `fetch`**, so tests and apps with their own HTTP layer can replace it.
- **`fieldErrors` camelCases the names.** The code comment: ASP.NET Core writes `Amount` or `$.amount`, while a form's fields are usually camelCase.
- **The server's answer is kept on the error** (`body`), so the runtime can show field messages and a caller can read the rest.

## Related
[form-runtime](form-runtime.md) · [form-module](form-module.md) · [Package README](README.md)
