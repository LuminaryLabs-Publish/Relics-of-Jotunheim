import {defineConfig} from 'vite';
import {resolve} from 'node:path';
export default defineConfig({build:{target:'esnext',rollupOptions:{input:{game:resolve(import.meta.dirname,'index.html'),spruceReview:resolve(import.meta.dirname,'spruce-review.html'),thicketReview:resolve(import.meta.dirname,'scripts/thicket-review.html'),volumeLab:resolve(import.meta.dirname,'scripts/r9-volume-lab.html')}}}});
