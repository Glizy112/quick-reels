export const instant = false;

import { createClient } from '@/lib/supabase/server' // adjust path if needed
import { notFound, redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import AssetUploader from '@/components/AssetUploader'
import ScreenRecorder from '@/components/ScreenRecorder'
import AssetBoard from '@/components/AssetBoard'
import ProjectPipelineBar from '@/components/ProjectPipelineBar'
import { Suspense } from 'react'

interface ProjectPageProps {
  params: Promise<{ id: string }>
}

export default async function ProjectPage({ params }: ProjectPageProps) {
  const { id } = await params
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore)

  // Get current user
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login') // or your login path
  }

  // Fetch the project
  const { data: project, error } = await supabase
    .from('projects')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (error || !project) {
    notFound()
  }

  // Get assets for this project
  const { data: assets } = await supabase
    .from('assets')
    .select('*')
    .eq('project_id', id)
    .order('sort_order', { ascending: true }).order('created_at', { ascending: false })
    //.order('created_at', { ascending: false })

  // Generate signed URLs for each asset (valid for 1 hour)
  const assetsWithUrls = await Promise.all(
    (assets || []).map(async (asset) => {
      const { data } = await supabase.storage
        .from('project-assets')
        .createSignedUrl(asset.file_path, 60 * 60) // 1 hour

      return {
        ...asset,
        signedUrl: data?.signedUrl || null,
      }
    })
  )

  // Server Action for uploading the recorded file
  async function uploadRecording(formData: FormData) {
    'use server'

    const file = formData.get('file') as File
    if (!file) return

    const cookieStore = await cookies();
    const supabase = createClient(cookieStore)
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) throw new Error('Not authenticated')

    const fileName = `screen-recording-${Date.now()}.webm`
    const filePath = `${user.id}/${id}/${fileName}`

    // Upload to storage
    const { error: uploadError } = await supabase.storage
      .from('project-assets')
      .upload(filePath, file)

    if (uploadError) throw uploadError

    // Save to assets table
    const { error: dbError } = await supabase.from('assets').insert({
      project_id: id,
      user_id: user.id,
      name: fileName,
      file_path: filePath,
      file_type: file.type,
      size: file.size,
    })

    if (dbError) throw dbError

    revalidatePath(`/projects/${id}`)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Suspense fallback={<p>Loading...</p>}>
      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-semibold text-gray-900">
            {project.title}
          </h1>
          {project.description && (
            <p className="text-gray-600 mt-1 text-sm">
              {project.description}
            </p>
          )}
        </div>

        <ProjectPipelineBar projectId={project.id}/>

        {/* Screen Recorder */}
        <div className="mb-8">
          <ScreenRecorder
            projectId={id}
            onUpload={async (file) => {
              "use server";
              const formData = new FormData()
              formData.append('file', file)
              await uploadRecording(formData)
            }}
          />
        </div>

        {/* Upload Area */}
        <AssetUploader projectId={id} />

        {/* Asset Board */}
        <AssetBoard projectId={id} projectTitle={project.title} assets={assetsWithUrls} />
        {/* <div className="bg-white border border-gray-200 rounded-xl p-6 mb-6">
          <h2 className="text-sm font-medium text-gray-700 mb-4">
            Assets ({assetsWithUrls?.length || 0})
          </h2>

          {assetsWithUrls.length === 0 ? (
            <div className="text-center py-16 text-gray-400 text-sm">
              No assets yet. Upload your first video or image.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {assetsWithUrls.map((asset) => (
                <div
                  key={asset.id}
                  className="border border-gray-200 rounded-lg overflow-hidden bg-gray-50"
                >
                  <div className="aspect-video bg-gray-100 flex items-center justify-center">
                    {asset.file_type.startsWith('image/') && asset.signedUrl? (
                      <img
                        //src={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/project-assets/${asset.file_path}`}
                        src={asset.signedUrl}
                        alt={asset.name}
                        className="w-full h-full object-cover"
                      />
                    ) : asset.file_type.startsWith('video/') && asset.signedUrl ? (
                      <video
                        src={asset.signedUrl}
                        className="w-full h-full object-cover"
                        muted
                      />
                    ) : (
                      <div className="text-xs text-gray-500">Preview unavailable</div>
                    )}
                  </div>
                  <div className="p-2">
                    <p className="text-xs truncate text-gray-700">{asset.name}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div> */}
      </div>
      </Suspense>
    </div>
  )
}