import { useEffect, useState } from "react";
import type { PCloudFolderListing } from "../../shared/api";
import "./App.css";

async function loadFolder(folderId: string): Promise<PCloudFolderListing> {
  const response = await fetch(`/folders/${folderId}`);
  const body = await response.json();
  if (!response.ok) {
    throw new Error(body.error ?? "Unable to load pCloud folder");
  }
  return body as PCloudFolderListing;
}

function formatSize(size: number | null): string {
  if (size === null) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function App() {
  const [folderId, setFolderId] = useState("0");
  const [listing, setListing] = useState<PCloudFolderListing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    loadFolder(folderId)
      .then((result) => {
        if (!active) return;
        setListing(result);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setError(
          reason instanceof Error
            ? reason.message
            : "Unable to load pCloud folder",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [folderId]);

  function navigate(nextFolderId: string) {
    setLoading(true);
    setError(null);
    setFolderId(nextFolderId);
  }

  return (
    <main className="browser">
      <header>
        <h1>{listing?.name ?? "pCloud files"}</h1>
        {folderId !== "0" && (
          <button type="button" onClick={() => navigate("0")}>
            Back to root
          </button>
        )}
      </header>

      {loading && <p role="status">Loading folder...</p>}
      {error && <p role="alert">{error}</p>}
      {!loading && !error && listing?.contents.length === 0 && (
        <p role="status">This folder is empty.</p>
      )}
      {!loading && !error && listing && listing.contents.length > 0 && (
        <ul className="contents" aria-label="Folder contents">
          {listing.contents.map((item) => (
            <li key={item.id}>
              {item.kind === "folder" ? (
                <button
                  type="button"
                  aria-label={`Open ${item.name}`}
                  onClick={() => navigate(item.id)}
                >
                  <span aria-hidden="true">Folder</span>
                  {item.name}
                </button>
              ) : (
                <div>
                  <strong>{item.name}</strong>
                  <span>{formatSize(item.size)}</span>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

export default App;
