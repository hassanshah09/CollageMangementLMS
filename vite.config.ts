import tailwindcss from '@tailwindcss/vite';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';

const rootDir = import.meta.dirname ?? path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(() => {
  return {
    plugins: [
      tailwindcss(),
      {
        name:'local-ocr',
        buildStart(){
          const assets:Record<string,string>={
            'worker.min.js':'tesseract.js/dist/worker.min.js',
            'tesseract-core-lstm.wasm.js':'tesseract.js-core/tesseract-core-lstm.wasm.js'
          };
          for(const lang of ['eng','urd'])assets[lang+'.traineddata.gz']='@tesseract.js-data/'+lang+'/4.0.0_best_int/'+lang+'.traineddata.gz';
          for(const [name,source] of Object.entries(assets)){
            this.emitFile({type:'asset',fileName:'ocr/'+name,source:fs.readFileSync(path.join(rootDir,'node_modules',source))});
          }
        },
        apply:'build'
      },
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) return;
          const distDir = path.resolve(rootDir, 'dist');
          const srcAssets = path.resolve(rootDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': rootDir,
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
