export const ErrorText = ({ error }: { error: unknown }) =>
  error ? <p role="alert" className="text-sm text-destructive">{error instanceof Error ? error.message : "حدث خطأ غير متوقع"}</p> : null;
