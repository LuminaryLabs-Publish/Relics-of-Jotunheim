import {defineConfig} from 'vite';
import {resolve} from 'node:path';
export default defineConfig({build:{target:'esnext',rollupOptions:{input:{game:resolve(import.meta.dirname,'index.html'),spruceReview:resolve(import.meta.dirname,'spruce-review.html')}}}});
