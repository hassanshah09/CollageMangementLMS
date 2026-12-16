import fs from 'node:fs';

import postcss from 'postcss';

let page=fs.readFileSync('dist/index.html','utf8');
const entry=page.match(/<script type="module"[^>]+src="([^"]+)"[^>]*><\/script>/);
const css=page.match(/<link rel="stylesheet" crossorigin href="([^"]+)">/);
if(!entry||!css) throw Error('Unexpected portal build output');
import {buildSync} from 'esbuild';
const common={bundle:true,loader:{'.css':'empty'},minify:true,legalComments:'none',define:{'process.env.NODE_ENV':'"production"'}};
const source=fs.readFileSync('src/main.ts','utf8')
  .replaceAll("import('./services/firestoreSync')","import('/assets/firestoreSync.js')")
  .replaceAll("import('./firebase')","import('/assets/firebase.js')");
const result=buildSync({...common,stdin:{contents:source,loader:'ts',resolveDir:'src'},
  external:['/assets/*'],format:'iife',target:'chrome64',write:false});
const js=result.outputFiles[0].text;
if(js.includes('require("/assets/')||/<\/script/i.test(js))throw Error('Invalid inline portal');
for(const f of fs.readdirSync('dist/assets'))if(/^(firebase|firestoreSync)-[\w-]+\.js$/.test(f))fs.unlinkSync('dist/assets/'+f);
buildSync({...common,entryPoints:{firebase:'src/firebase.ts',firestoreSync:'src/services/firestoreSync.ts'},
  format:'esm',splitting:true,target:'chrome70',outdir:'dist/assets'});
const rules=postcss.parse(fs.readFileSync('dist'+css[1],'utf8'));
// Older Android WebViews ignore entire @layer blocks.
rules.walkAtRules('layer', rule=>rule.nodes ? rule.replaceWith(...rule.nodes.slice()) : rule.remove());
const style=rules.toString().replaceAll(' in oklab','');
page=page.replace(entry[0],'').replace(css[0],()=>'<style>'+style+'</style>');
page=page.replace('</body>',()=>'<script>'+js+'</script></body>');
fs.writeFileSync('dist/index.html',page);
fs.unlinkSync('dist'+entry[1]);
fs.unlinkSync('dist'+css[1]);



