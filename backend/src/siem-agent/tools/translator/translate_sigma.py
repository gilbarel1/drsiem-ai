import sys
from sigma.backends.splunk import SplunkBackend
from sigma.collection import SigmaCollection
from sigma.pipelines.sysmon import sysmon_pipeline


def main() -> None:
    try:
        rule = sys.stdin.read()
        if not rule.strip():
            return

        backend = SplunkBackend(processing_pipeline=sysmon_pipeline())
        rules = SigmaCollection.from_yaml(rule)
        result = backend.convert(rules)

        if isinstance(result, list):
            output = "\n".join(result)
        else:
            output = str(result)

        sys.stdout.write(output)
    except Exception as e:
        sys.stderr.write(str(e))
        sys.exit(1)


if __name__ == "__main__":
    main()

