// 'use client'

// import { useState } from 'react'
// import { createClient } from '@/lib/supabase/client' // your browser client
// import { useRouter } from 'next/navigation'

// interface AssetUploaderProps {
//   projectId: string
// }

// export default function AssetUploader({ projectId }: AssetUploaderProps) {
//   const [uploading, setUploading] = useState(false)
//   const [error, setError] = useState<string | null>(null)
//   const router = useRouter()
//   const supabase = createClient()

//   async function handleUpload(event: React.ChangeEvent<HTMLInputElement>) {
//     try {
//       setUploading(true)
//       setError(null)

//       const file = event.target.files?.[0]
//       if (!file) return

//       // Only allow video and image
//       if (!file.type.startsWith('video/') && !file.type.startsWith('image/')) {
//         throw new Error('Only video and image files are allowed')
//       }

//       const {
//         data: { user },
//       } = await supabase.auth.getUser()

//       if (!user) throw new Error('Not authenticated')

//       // Create a unique file path: userId/projectId/timestamp-filename
//       const fileExt = file.name.split('.').pop()
//       const fileName = `${Date.now()}-${file.name}`
//       const filePath = `${user.id}/${projectId}/${fileName}`

//       // 1. Upload to Storage
//       const { error: uploadError } = await supabase.storage
//         .from('project-assets')
//         .upload(filePath, file)

//       if (uploadError) throw uploadError

//       // 2. Save metadata in assets table
//       const { error: dbError } = await supabase.from('assets').insert({
//         project_id: projectId,
//         user_id: user.id,
//         name: file.name,
//         file_path: filePath,
//         file_type: file.type,
//         size: file.size,
//       })

//       if (dbError) throw dbError

//       // Refresh the page to show the new asset
//       router.refresh()
//     } catch (err: any) {
//       console.error(err)
//       setError(err.message || 'Upload failed')
//     } finally {
//       setUploading(false)
//       // Reset the input
//       event.target.value = ''
//     }
//   }

//   return (
//     <div className="mb-6">
//       <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-gray-300 rounded-xl cursor-pointer hover:bg-gray-50 transition">
//         <div className="flex flex-col items-center justify-center pt-5 pb-6">
//           <p className="text-sm text-gray-600">
//             {uploading ? 'Uploading...' : 'Click to upload video or image'}
//           </p>
//           <p className="text-xs text-gray-400 mt-1">MP4, MOV, JPG, PNG, etc.</p>
//         </div>
//         <input
//           type="file"
//           accept="video/*,image/*"
//           className="hidden"
//           onChange={handleUpload}
//           disabled={uploading}
//         />
//       </label>

//       {error && (
//         <p className="text-sm text-red-600 mt-2">{error}</p>
//       )}
//     </div>
//   )
// }

'use client'

import { useState, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

interface AssetUploaderProps {
  projectId: string
}

export default function AssetUploader({ projectId }: AssetUploaderProps) {
  const [uploading, setUploading] = useState(false)
  const [uploadStatus, setUploadStatus] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const router = useRouter()
  const supabase = createClient()

  async function processFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList)
    if (files.length === 0) return

    try {
      setUploading(true)
      setError(null)

      const validFiles = files.filter(
        (f) => f.type.startsWith('video/') || f.type.startsWith('image/')
      )

      if (validFiles.length === 0) {
        throw new Error('Only video and image files are allowed')
      }

      const {
        data: { user },
      } = await supabase.auth.getUser()
      console.log(user)
      if (!user) throw new Error('Not authenticated')

      for (let i = 0; i < validFiles.length; i++) {
        const file = validFiles[i]
        setUploadStatus(
          validFiles.length > 1
            ? `Uploading ${i + 1} of ${validFiles.length}: ${file.name}...`
            : `Uploading ${file.name}...`
        )

        const fileName = `${Date.now()}-${file.name}`
        const filePath = `${user.id}/${projectId}/${fileName}`

        // 1. Upload to Storage
        const { error: uploadError } = await supabase.storage
          .from('project-assets')
          .upload(filePath, file)

        if (uploadError) throw uploadError

        // 2. Save metadata in assets table
        const { error: dbError } = await supabase.from('assets').insert({
          project_id: projectId,
          user_id: user.id,
          name: file.name,
          file_path: filePath,
          file_type: file.type,
          size: file.size,
          tag: 'None',
          sort_order: 0,
        })

        if (dbError) throw dbError
      }

      router.refresh()
    } catch (err: any) {
      console.error(err)
      setError(err.message || 'Upload failed')
    } finally {
      setUploading(false)
      setUploadStatus(null)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  function handleDragOver(e: React.DragEvent<HTMLLabelElement>) {
    e.preventDefault()
    if (!uploading && e.dataTransfer.types.includes('Files')) {
      setIsDragging(true)
    }
  }

  function handleDragLeave(e: React.DragEvent<HTMLLabelElement>) {
    e.preventDefault()
    if (e.currentTarget === e.target) {
      setIsDragging(false)
    }
  }

  async function handleDrop(e: React.DragEvent<HTMLLabelElement>) {
    e.preventDefault()
    setIsDragging(false)
    if (uploading) return

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await processFiles(e.dataTransfer.files)
    }
  }

  return (
    <div className="mb-6">
      <label
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-xl transition ${
          uploading
            ? 'border-gray-300 bg-gray-50 cursor-wait opacity-70'
            : isDragging
            ? 'border-black bg-gray-100/80 scale-[1.005] cursor-copy'
            : 'border-gray-300 cursor-pointer hover:bg-gray-50'
        }`}
      >
        <div className="flex flex-col items-center justify-center pt-5 pb-6 pointer-events-none text-center px-4">
          <p className="text-sm text-gray-700 font-medium">
            {uploading
              ? uploadStatus || 'Uploading...'
              : isDragging
              ? 'Drop video or image files here'
              : 'Drag & drop video or image here, or click to upload'}
          </p>
          <p className="text-xs text-gray-400 mt-1">
            MP4, WebM, MOV, JPG, PNG (multiple files supported)
          </p>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="video/*,image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) processFiles(e.target.files)
          }}
          disabled={uploading}
        />
      </label>

      {error && <p className="text-sm text-red-600 mt-2">{error}</p>}
    </div>
  )
}