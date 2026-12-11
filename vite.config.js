import {defineConfig} from 'vite';
import {resolve} from 'node:path';
import {copyFileSync} from 'node:fs';
let releaseRoot,releaseOut;
const rootRelease={name:'relics-canonical-pages-entry',apply:'build',configResolved(config){releaseRoot=config.root;releaseOut=config.build.outDir;},closeBundle(){copyFileSync(resolve(releaseRoot,'public/assets/roj-runtime/root.html'),resolve(releaseRoot,releaseOut,'index.html'));}};
export default defineConfig({plugins:[rootRelease],build:{target:'esnext',rollupOptions:{input:{game:resolve(import.meta.dirname,'index.html'),foundry:resolve(import.meta.dirname,'enemy-foundry.html'),r16Environment:resolve(import.meta.dirname,'r16-environment.html'),r18Comparison:resolve(import.meta.dirname,'r18-compare.html'),r17Character:resolve(import.meta.dirname,'character-foundry.html'),r16PlayerLab:resolve(import.meta.dirname,'scripts/r16-player-lab.html'),spruceReview:resolve(import.meta.dirname,'spruce-review.html'),thicketReview:resolve(import.meta.dirname,'scripts/thicket-review.html'),volumeLab:resolve(import.meta.dirname,'scripts/r9-volume-lab.html')}}}});
