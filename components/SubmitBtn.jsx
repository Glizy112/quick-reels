"use client"

import { Button } from '../components/ui/button'
import { redirect } from 'next/navigation'

function SubmitBtn() {
  return (
    <Button
        className="flex h-12 w-full items-center justify-center rounded-full border border-solid border-black/8 px-5 transition-colors hover:border-transparent hover:bg-black/4 dark:border-white/[.145] dark:hover:bg-[#1a1a1a] md:w-39.5"
        onClick={()=> redirect('/projects')}
    >
        Create New
    </Button>
  )
}

export default SubmitBtn