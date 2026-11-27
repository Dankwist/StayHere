import { useEffect, useState } from "react";

export const categoryName = (name) =>
  ({
    Стандарт: "Classic",
    Семейный: "Family",
    Люкс: "Suite",
  })[name] || name;

export const money = (amount) => new Intl.NumberFormat("en-US").format(amount) + " ₸";

export function roomPhoto(room) {
  const category = categoryName(room.category.name);
  return (
    "/rooms/" + ({ Family: "family", Suite: "suite" }[category] || "standard") + ".jpg"
  );
}

export async function api(
  path,
  { method = "GET", body, signal, blob = false, upload = false } = {},
) {
  const token = sessionStorage.getItem("stayhere.token");
  const headers = {};
  if (body !== undefined)
    headers["Content-Type"] = upload ? body.type : "application/json";
  if (token) headers.Authorization = "Bearer " + token;
  const response = await fetch("/api" + path, {
    method,
    headers,
    signal,
    body: body === undefined || upload ? body : JSON.stringify(body),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    if (
      response.status === 401 &&
      token &&
      sessionStorage.getItem("stayhere.token") === token &&
      path !== "/auth/login" &&
      path !== "/auth/register"
    ) {
      sessionStorage.removeItem("stayhere.token");
      window.dispatchEvent(new Event("stayhere-session"));
    }
    if (response.status >= 500)
      throw new Error("The server is unavailable. Please try again.");
    throw new Error(
      data.error || "The request could not be completed. Please try again.",
    );
  }
  if (blob) return response.blob();
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error("The hotel API returned an unexpected response.");
  }
  return response.json();
}

export function useResource(path, revision = 0) {
  const [result, setResult] = useState({});
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    api(path, { signal: controller.signal }).then(
      (data) => setResult({ path, revision, data }),
      (error) => {
        if (!controller.signal.aborted)
          setResult((previous) => ({
            path,
            revision,
            data: previous.path === path ? previous.data : undefined,
            error: error.message,
          }));
      },
    );
    return () => controller.abort();
  }, [path, revision]);
  return result.path === path ? result : {};
}
