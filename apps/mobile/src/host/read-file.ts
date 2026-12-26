// React Native has this, but its types leave it out.
declare function atob(base64: string): string;

/**
 * A file's bytes. On Android a `file://` address can only be read as a blob, and React Native can only
 * open a blob as text, so the bytes go through base64.
 */
export function readFile(path: string): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const unreadable = () => reject(new Error('The file could not be read'));
    const request = new XMLHttpRequest();
    request.open('GET', path.startsWith('file://') ? path : `file://${path}`);
    request.responseType = 'blob';
    request.onerror = unreadable;
    request.onload = () => {
      const reader = new FileReader();
      reader.onerror = unreadable;
      reader.onload = () => {
        const url = String(reader.result);
        const bytes = Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c: string) => c.charCodeAt(0));
        if (bytes.length) resolve(bytes);
        else reject(new Error('The file is empty'));
      };
      reader.readAsDataURL(request.response as Blob);
    };
    request.send();
  });
}
