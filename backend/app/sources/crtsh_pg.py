from __future__ import annotations

import asyncio

import asyncpg

from ..errors import ApiError
from .crtsh import MAX_CERT_ROWS, RawCertRecord, clean_issuer_name


async def fetch_crtsh_pg_records(
    host: str, *, max_rows: int = MAX_CERT_ROWS
) -> tuple[list[RawCertRecord], bool]:
    """Optional experimental fallback querying crt.sh public read-only Postgres."""
    conn: asyncpg.Connection | None = None
    try:
        conn = await asyncio.wait_for(
            asyncpg.connect(
                host="crt.sh",
                port=5432,
                database="certwatch",
                user="guest",
                timeout=8.0,
            ),
            timeout=10.0,
        )
        await conn.execute("SET statement_timeout = '22000'")
        rows = await asyncio.wait_for(
            conn.fetch(
                """
                SELECT cai.certificate_id AS id,
                       cai.name_value AS name_value,
                       c.not_before AS not_before,
                       c.not_after AS not_after,
                       ca.name AS issuer_name
                FROM certificate_and_identities cai
                JOIN certificate c ON c.id = cai.certificate_id
                LEFT JOIN ca ON ca.id = c.issuer_ca_id
                WHERE reverse(lower(cai.name_value)) LIKE reverse(lower($1))
                LIMIT $2
                """,
                f"%.{host}",
                max_rows + 1,
            ),
            timeout=25.0,
        )
        truncated = len(rows) > max_rows
        records: list[RawCertRecord] = []
        for row in rows[:max_rows]:
            nb = row["not_before"].date().isoformat() if row["not_before"] else ""
            na = row["not_after"].date().isoformat() if row["not_after"] else nb
            if not nb:
                continue
            cid = int(row["id"]) if row["id"] is not None else None
            records.append(
                RawCertRecord(
                    cert_id=cid,
                    dedup_key=str(cid or len(records)),
                    issuer_display=clean_issuer_name(row["issuer_name"]),
                    names=[str(row["name_value"] or "")],
                    not_before=nb,
                    not_after=na,
                )
            )
        return records, truncated
    except TimeoutError as exc:
        raise ApiError(
            "UPSTREAM_TIMEOUT", "crt.sh Postgres fallback timed out.", detail=str(exc)
        ) from exc
    except Exception as exc:
        raise ApiError(
            "UPSTREAM_UNAVAILABLE",
            "crt.sh Postgres fallback failed.",
            detail=type(exc).__name__,
        ) from exc
    finally:
        if conn is not None:
            await conn.close()
