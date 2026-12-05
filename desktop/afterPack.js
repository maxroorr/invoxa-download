// Sets the INVOXA icon + NEXORA version info on the Windows exe in pure JS (no wine needed)
const path = require('path'); const fs = require('fs');
exports.default = async function (ctx) {
  if (ctx.electronPlatformName !== 'win32') return;
  const ResEdit = await import('resedit');
  const R = ResEdit.default || ResEdit;
  const exe = path.join(ctx.appOutDir, `${ctx.packager.appInfo.productFilename}.exe`);
  const data = fs.readFileSync(exe);
  const pe = R.NtExecutable.from(data, { ignoreCert: true });
  const res = R.NtExecutableResource.from(pe);
  const ico = R.Data.IconFile.from(fs.readFileSync(path.join(__dirname, 'build', 'icon.ico')));
  const groups = R.Resource.IconGroupEntry.fromEntries(res.entries);
  const gid = groups.length ? groups[0].id : 1; const lang = groups.length ? groups[0].lang : 1033;
  R.Resource.IconGroupEntry.replaceIconsForResource(res.entries, gid, lang, ico.icons.map(i => i.data));
  const vis = R.Resource.VersionInfo.fromEntries(res.entries);
  const vi = vis[0] || R.Resource.VersionInfo.createEmpty();
  const v = ctx.packager.appInfo.version.split('.').map(Number);
  vi.setFileVersion(v[0], v[1], v[2], 0, 1033); vi.setProductVersion(v[0], v[1], v[2], 0, 1033);
  vi.setStringValues({ lang: 1033, codepage: 1200 }, {
    CompanyName: 'NEXORA LLC', FileDescription: 'INVOXA Invoice Studio', ProductName: 'INVOXA Invoice Studio',
    LegalCopyright: 'Copyright (c) 2026 NEXORA LLC', InternalName: 'INVOXA', OriginalFilename: 'INVOXA Invoice Studio.exe',
    FileVersion: ctx.packager.appInfo.version, ProductVersion: ctx.packager.appInfo.version
  });
  vi.outputToResourceEntries(res.entries);
  res.outputResource(pe);
  fs.writeFileSync(exe, Buffer.from(pe.generate()));
  console.log('  • INVOXA icon + version info applied to', path.basename(exe));
};
