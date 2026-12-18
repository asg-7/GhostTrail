import pytest

from app.classify import classify_keyword_bucket, classify_node


@pytest.mark.parametrize(
    ("label", "expected"),
    [
        ("@", "root"),
        ("dev", "internal"),
        ("dev2", "internal"),
        ("staging-app", "internal"),
        ("stg-api", "internal"),  # internal > infra precedence
        ("beta.shop", "internal"),  # internal > customer precedence
        ("admin-portal", "internal"),
        ("qa1", "internal"),
        ("preprod-checkout", "internal"),
        ("grafana", "internal"),
        ("gitlab.corp", "internal"),
        ("sandbox", "internal"),
        ("internal-docs", "internal"),
        ("api", "infra"),
        ("api-eu", "infra"),
        ("mail.eu", "infra"),
        ("cdn2", "infra"),
        ("static.assets", "infra"),
        ("graphql", "infra"),
        ("auth.sso", "infra"),
        ("oauth", "infra"),
        ("metrics", "infra"),
        ("redis-01", "infra"),
        ("www", "customer"),
        ("app", "customer"),
        ("mobile", "customer"),
        ("shop", "customer"),
        ("checkout", "customer"),
        ("careers", "customer"),
        ("dev-portal", "customer"),
        ("developers", "customer"),
        ("blog", "customer"),
        ("xyz123", "other"),
        ("cobalt-7", "other"),
        ("node99", "other"),
    ],
)
def test_classify_keyword_bucket(label, expected):
    assert classify_keyword_bucket(label) == expected


def test_classify_node_precedence():
    assert classify_node(is_root=True, label="@", resolves=False, dns_wildcard=False) == (
        "root",
        "unknown",
    )
    assert classify_node(is_root=False, label="api", resolves=False, dns_wildcard=False) == (
        "ghost",
        "ghost",
    )
    # Wildcard DNS disables ghost classification
    assert classify_node(is_root=False, label="api", resolves=False, dns_wildcard=True) == (
        "infra",
        "unknown",
    )
    assert classify_node(is_root=False, label="www", resolves=True, dns_wildcard=False) == (
        "customer",
        "active",
    )
