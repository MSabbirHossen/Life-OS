// Whether a failed data load should be shown to the user as an error.
//
// Network failures (offline, timeout: no response), server errors and rate
// limiting are real failures: without a notice, the page would show its empty
// state and look as if the user had no data. 401/403 are not shown here:
// guests exploring the app get them by design, and an expired session is
// already handled by the API client.
export const isLoadFailure = (err) => {
  const status = err?.response?.status;
  if (!status) return true;
  return status >= 500 || status === 429 || status === 404;
};
