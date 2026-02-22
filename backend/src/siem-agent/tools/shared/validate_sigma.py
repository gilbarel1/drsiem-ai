"""
Sigma rule validator for pySigma 0.10.x

Reads a Sigma rule (or multi-document YAML with correlations) from stdin and
validates it using pySigma's SigmaCollection parser WITHOUT performing any
backend translation. Exits 0 on success, 1 on error.
"""
import sys
from sigma.collection import SigmaCollection
from sigma.rule import SigmaRule


def main() -> None:
    try:
        rule = sys.stdin.read()
        if not rule.strip():
            sys.stderr.write("Empty rule: nothing to validate")
            sys.exit(1)

        # Parse with error collection so we get all errors, not just the first
        coll = SigmaCollection.from_yaml(rule, collect_errors=True)

        if coll.errors:
            errors_text = "\n".join(str(e) for e in coll.errors)
            sys.stderr.write(f"Sigma validation failed:\n{errors_text}")
            sys.exit(1)

        rule_count = sum(1 for r in coll if isinstance(r, SigmaRule))
        corr_count = sum(1 for r in coll if not isinstance(r, SigmaRule))

        summary_parts = []
        if rule_count:
            summary_parts.append(f"{rule_count} detection rule(s)")
        if corr_count:
            summary_parts.append(f"{corr_count} correlation rule(s)")

        sys.stdout.write(f"Valid Sigma rule: {', '.join(summary_parts)}")

    except Exception as e:
        sys.stderr.write(str(e))
        sys.exit(1)


if __name__ == "__main__":
    main()
