import {readFile,writeFile} from 'node:fs/promises';
const p=JSON.parse(await readFile('package.json','utf8'));
let text='# Third-party dependencies\n\nDirect dependencies for the application, development and comparison tests. Versions are pinned in package-lock.json. Package license files remain in node_modules and must accompany any future distribution. Distribution review is incomplete.\n\n| Package | Version | Declared license |\n|---|---|---|\n';
for(const name of Object.keys({...p.dependencies,...p.devDependencies}).sort()){const pkg=JSON.parse(await readFile(`node_modules/${name}/package.json`,'utf8'));text+=`| ${name} | ${pkg.version} | ${pkg.license??'REVIEW REQUIRED'} |\n`}
text+='\nEmbedPDF includes PDFium and font-related transitive assets. Their redistribution notices require a separate full audit before public distribution. The official MCP Apps PDF Server source is comparison-only under .local and is not shipped. No root license has been selected.\n';
for (const [name, file] of [
  ['diff', 'LICENSE'],
  ['lucide-react', 'LICENSE'],
  ['@citation-js/core', 'LICENSE.md'],
  ['@citation-js/plugin-bibtex', 'LICENSE.md'],
]) {
  const license = await readFile(`node_modules/${name}/${file}`, 'utf8');
  text += `\n## ${name}\n\n${license.replace(/[ \t]+$/gm, '').trim()}\n`;
}
await writeFile('THIRD_PARTY_NOTICES.md',text);
