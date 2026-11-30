'use server'

import { createClient } from '@/lib/supabase/server' // adjust path to your server client
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'

export async function createProject(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore)

  // Get current user
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    throw new Error('You must be logged in to create a project')
  }

  const title = formData.get('title') as string
  const description = formData.get('description') as string

  if (!title || title.trim().length === 0) {
    throw new Error('Project title is required')
  }

  const { data, error } = await supabase
    .from('projects')
    .insert({
      user_id: user.id,
      title: title.trim(),
      description: description?.trim() || null,
    })
    .select()
    .single()

  if (error) {
    console.error('Error creating project:', error)
    throw new Error('Failed to create project')
  }

  // Revalidate the projects list
  revalidatePath('/projects')

  // Redirect to the new project
  redirect(`/projects/${data.id}`)
}