# Payment import schema

2026-12-26

Page42 [imports](../src/import.ts#L295) a JSON array, a CSV with headers, or a Horizon Testnet page containing `_embedded.records`. It preserves row order and duplicates for verification. Import alone cannot establish network origin or confirm a match against the reference.

## Canonical row

This one-row JSON array uses the first payment in [actual.json](../public/actual.json). It illustrates the format. Verification expects the full snapshot, so submitting only this row produces missing-payment issues.

```json
[
  {
    "key": "ce42d220c67babe01950656dc27dc92a50dc1ae7c84f3325bf4ff4a0781cb14e/0",
    "ledger": 6217200,
    "from": "GBTORQK3ZR3RPJF4WTTSH5KVDOAZ4BJI7PD2ECLSBDNHRG4ICNC4JJZV",
    "to": "GB5FCYPSK4ET44OVBXLJHWFW5LNG3ZLPUFSJTJBCGIM43JIU4RGYRLCH",
    "asset": "native",
    "amount": "20000000"
  }
]
```

Use exactly these six [Payment fields](../src/types.ts#L1). [CSV](../src/import.ts#L266) accepts the same headers in any order and converts only `ledger` to a number.

| Field | [Validation rules](../src/import.ts#L60) |
| --- | --- |
| `key` | 64 lowercase hexadecimal characters for the outer transaction hash, then `/` and the original zero-based operation index 0–99 without leading zeros |
| `ledger` | Integer from 1 to 4,294,967,295. Omit leading zeros in CSV. |
| `from`, `to` | Checksummed Stellar G or M addresses |
| `asset` | `native` or `CODE:issuer` with 1–12 ASCII letters or digits and a checksummed G issuer |
| `amount` | Integer string in stroops from `"1"` to `"9223372036854775807"` without leading zeros |

## Horizon conversion and scope

[Horizon import](../src/import.ts#L148) accepts only successful classic `payment` operations. If supplied, `type_i` must be `1`, `network` must be `testnet`, and links must point to Horizon Testnet.

- **Identity** — Supply a positive signed 64-bit decimal `id` string. Its upper 32 bits give the ledger, the middle 20 bits must be nonzero, and the low 12 bits minus one give the index appended to `transaction_hash`. Any supplied `paging_token` must equal `id`, and `ledger` must match the decoded value.
- **Addresses** — Supply G addresses. A matching [muxed M address](../src/import.ts#L87) replaces its G address. Any muxed ID must match the M address as a decimal string.
- **Assets** — Omit code and issuer for `native`. For credit assets, combine code and issuer as `CODE:issuer`. Use `credit_alphanum4` for 1–4 characters and `credit_alphanum12` for 5–12.
- **Amounts** — Use a decimal string with up to seven fractional digits. Page42 pads the fraction to seven places and removes the decimal point. For example, `"2.0"` becomes `"20000000"`. The same canonical limits apply.
