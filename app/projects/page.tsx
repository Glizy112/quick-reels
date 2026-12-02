export const instant = false;

import Link from "next/link";
import CreateProjectForm from '@/components/CreateProjectForm'
import { createClient } from '@/lib/supabase/server'
import { cookies } from 'next/headers'
import ProjectPipelineBadge from "@/components/ProjectPipelineBadge";
import { Suspense } from "react";

async function Projects() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore)

  const { data: projects, error } = await supabase
    .from("projects")
    .select("id, title, description, created_at, updated_at")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching projects:", error);
    // You can throw or show a nice error UI
  }

  return (
    <div className="container mx-auto py-8 px-4">
      <Suspense fallback={<p>Loading...</p>}>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-semibold">Projects</h1>
        <CreateProjectForm />
      </div>
      {!projects || projects.length === 0 ? (
        <p className="text-muted-foreground">No projects yet. Create one!</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <Link
              key={project.id}
              href={`/projects/${project.id}`}
              className="border rounded-lg p-4 hover:bg-accent transition-colors"
            >
              <div className="flex justify-between items-start w-full">
                <h2 className="font-semibold text-lg">{project.title}</h2>
                <ProjectPipelineBadge projectId={project.id}/>
              </div>
              {project.description && (
                <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                  {project.description}
                </p>
              )}
              <p className="text-xs text-muted-foreground mt-3">
                Created {new Date(project.created_at).toLocaleDateString()}
              </p>
            </Link>
          ))}
        </div>
      )}
      </Suspense>
    </div>
  )
}

export default Projects