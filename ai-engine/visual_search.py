import argparse
import json
import sys

from models.visual_search import search_similar_images


def main() -> None:
    parser = argparse.ArgumentParser(
        description="NEUROCART local ResNet18 visual search"
    )
    parser.add_argument("image", help="Path to the query image")
    parser.add_argument("--top-k", type=int, default=5)
    args = parser.parse_args()

    try:
        results = search_similar_images(args.image, top_k=args.top_k)
    except (FileNotFoundError, ValueError, OSError) as error:
        print(
            json.dumps({"status": "error", "message": str(error)}, indent=2),
            file=sys.stderr,
        )
        raise SystemExit(1) from error

    print(
        json.dumps(
            {
                "engine": "NEUROCART Visual Search",
                "model": "ResNet18",
                "framework": "PyTorch",
                "device": "CPU",
                "status": "success",
                "total_results": len(results),
                "results": results,
            },
            indent=2,
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    main()