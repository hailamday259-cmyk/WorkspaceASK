import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        // Tách thư viện ra chunk riêng. React và Supabase gần như không đổi
        // giữa các lần deploy, nên người dùng chỉ tải lại phần app — mỗi lần
        // sửa một dòng giao diện không bắt cả phòng tải lại 170 KB.
        // Khớp theo đường dẫn node_modules, không theo tên gói: liệt kê
        // 'react-dom' không kéo theo react-dom/client, nên chunk sinh ra gần
        // như rỗng mà nhìn vẫn tưởng đã tách xong.
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (/node_modules\/@supabase\//.test(id)) return 'supabase'
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'vendor'
        },
      },
    },
  },
})
