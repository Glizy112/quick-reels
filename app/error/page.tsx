export const instant = false;

import { Suspense } from "react";

export default async function ErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string }>;
}) {
  const { message } = await searchParams;
  return (
    <div>
      <Suspense fallback={<p>Loading...</p>}>
        <h1>Authentication Error</h1>
        <p>{message || 'Something went wrong.'}</p>
      </Suspense>
    </div>
  );
}
