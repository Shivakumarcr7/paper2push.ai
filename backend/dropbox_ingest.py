import os
import io
from typing import List, Dict, Tuple
import dropbox
from dropbox.files import FileMetadata
import fitz


def parse_pdf_bytes(file_bytes: bytes) -> str:
    doc = fitz.open(stream=file_bytes, filetype="pdf")
    pages = []
    for page in doc:
        text = page.get_text("text")
        if text:
            pages.append(text.strip())
    doc.close()
    return "\n\n".join(pages)


def fetch_dropbox_workspace(
    folder_path: str,
    access_token: str | None = None
) -> Tuple[List[Dict[str, str]], List[str]]:
    token = access_token or os.environ.get("DROPBOX_ACCESS_TOKEN", "")
    if not token:
        raise ValueError("Missing Dropbox access token")

    dbx = dropbox.Dropbox(token)
    normalized_path = "" if folder_path.strip() in ("/", "") else folder_path.strip()
    result = dbx.files_list_folder(normalized_path)

    documents: List[Dict[str, str]] = []
    discovered_skills: List[str] = []

    for entry in result.entries:
        if not isinstance(entry, FileMetadata):
            continue
        lower_name = entry.name.lower()
        if lower_name.endswith((".pdf", ".txt", ".md")):
            _, response = dbx.files_download(entry.path_lower)
            raw_bytes = response.content
            if lower_name.endswith(".pdf"):
                text_content = parse_pdf_bytes(raw_bytes)
            else:
                text_content = raw_bytes.decode("utf-8", errors="replace")

            if "skills" in lower_name:
                for token_item in text_content.replace("\n", ",").split(","):
                    cleaned = token_item.strip()
                    if cleaned:
                        discovered_skills.append(cleaned)
            else:
                documents.append({
                    "name": entry.name,
                    "content": text_content
                })

    return documents, discovered_skills
