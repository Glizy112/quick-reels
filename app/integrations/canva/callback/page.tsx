// 'use client'

// import { useEffect } from 'react'
// import { useRouter, useSearchParams } from 'next/navigation'

// export default function CanvaCallbackPage() {
//   const router = useRouter()
//   const searchParams = useSearchParams()

//   useEffect(() => {
//     const oauthError = searchParams.get('error')
//     if (oauthError) {
//       router.replace(`/?canva_error=${encodeURIComponent(oauthError)}`)
//       return
//     }

//     const code = searchParams.get('code')
//     const state = searchParams.get('state')

//     if (!code || !state) {
//       router.replace('/?canva_error=missing_oauth_code')
//       return
//     }

//     fetch('/api/integrations/canva/complete', {
//       method: 'POST',
//       headers: { 'Content-Type': 'application/json' },
//       body: JSON.stringify({ code, state }),
//     })
//       .then(async (res) => {
//         const data = await res.json()
//         if (!res.ok) {
//           throw new Error(data.error || 'Failed to finish Canva connection')
//         }
//         router.replace(`${data.returnTo || '/'}?canva_connected=1`)
//       })
//       .catch((err) => {
//         router.replace(`/?canva_error=${encodeURIComponent(err.message)}`)
//       })
//   }, [router, searchParams])

//   return (
//     <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] text-xs text-gray-500">
//       Finishing Canva connection...
//     </div>
//   )
// }


'use client'

import { useEffect, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'

export default function CanvaCallbackPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const startedRef = useRef(false)

  useEffect(() => {
    if (startedRef.current) return
    startedRef.current = true

    const oauthError = searchParams.get('error')
    if (oauthError) {
      router.replace(`/?canva_error=${encodeURIComponent(oauthError)}`)
      return
    }

    const code = searchParams.get('code')
    const state = searchParams.get('state')

    if (!code || !state) {
      router.replace('/?canva_error=missing_oauth_code')
      return
    }

    fetch('/api/integrations/canva/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, state }),
    })
      .then(async (res) => {
        const data = await res.json()
        if (!res.ok) {
          throw new Error(data.error || 'Failed to finish Canva connection')
        }
        router.replace(`${data.returnTo || '/'}?canva_connected=1`)
      })
      .catch((err) => {
        router.replace(`/?canva_error=${encodeURIComponent(err.message)}`)
      })
  }, [router, searchParams])

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] text-xs text-gray-500">
      Finishing Canva connection...
    </div>
  )
}