export default async function ErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string }>;
}) {
  const { message } = await searchParams;
  return (
    <div>
      <h1>Authentication Error</h1>
      <p>{message || 'Something went wrong.'}</p>
    </div>
  );
}
