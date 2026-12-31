// GitHub Pages only serves real files. Keep the reader's logical paths intact
// and put them in the fragment so a shared link always loads the same index.
export const staticSite=globalThis.document?.documentElement.hasAttribute('data-static')??false;
export const href=path=>staticSite?'#'+path:path;

export function route(source=location){
  if(!staticSite)return source;
  const path=source.hash.slice(1);
  return new URL(/^\/(?![\/\\])/.test(path)?path:'/',source.origin);
}
