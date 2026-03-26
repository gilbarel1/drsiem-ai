import sys
import warnings
from sigma.backends.QRadarAQL import QRadarAQLBackend
from sigma.collection import SigmaCollection
from sigma.pipelines.QRadarAQL.QRadarAQL import QRadarAQL_payload_pipeline

warnings.filterwarnings("ignore")


def main() -> None:
    try:
        rule = sys.stdin.read()
        if not rule.strip():
            return

        backend = QRadarAQLBackend(QRadarAQL_payload_pipeline())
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
