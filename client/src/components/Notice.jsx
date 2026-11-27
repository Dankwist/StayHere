export function Notice({ children, error = false }) {
  return (
    <div className="status-card" role={error ? "alert" : "status"}>
      {children}
    </div>
  );
}
