from pathlib import Path
from typing import List, Dict


class KnowledgeLoader:
    def __init__(self) -> None:
        current_file = Path(__file__).resolve()
        project_root = current_file.parents[4]
        self.base_path = project_root / "knowledge-base" / "raw" / "emergency_protocols"

    def load_protocols(self) -> List[Dict]:
        documents: List[Dict] = []

        if not self.base_path.exists():
            print(f"[KnowledgeLoader] Protocol path not found: {self.base_path}")
            return documents

        for file_path in self.base_path.glob("*.txt"):
            try:
                content = file_path.read_text(encoding="utf-8").strip()
                documents.append(
                    {
                        "doc_id": file_path.stem,
                        "title": file_path.stem.replace("_", " ").title(),
                        "content": content,
                        "source": str(file_path),
                    }
                )
            except Exception as exc:
                print(f"[KnowledgeLoader] Failed to load {file_path}: {exc}")
                continue

        print(f"[KnowledgeLoader] Loaded {len(documents)} protocol document(s)")

        # Build Titan Embed vector index after loading
        try:
            from app.services.nova.embeddings_service import embeddings_service
            embeddings_service.build_index(documents)
        except Exception as exc:
            print(f"[KnowledgeLoader] Vector index build skipped: {exc}")

        return documents


knowledge_loader = KnowledgeLoader()