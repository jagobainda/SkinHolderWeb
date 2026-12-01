# 0006 Derive API types from the C# DTOs

## Status

Accepted.

## Context

The environment OpenAPI 3.0.4 file describes the routes but loses nullability
for referenced objects such as `StatsSummaryDto.lastRegistro` and for dictionary
values such as `PortfolioChangeDto.markets`. It also marks non-null strings
and collections as nullable. The C# records and captured JSON distinguish a
missing market key from a present key whose value is null.

## Decision

Maintain TypeScript DTOs in `src/lib/api/types.ts` with the original C# names
and camelCase JSON fields. Match stats records by name in
`DTOs/Stats/{PortfolioStatsDto,ItemStatsDto,SnapshotStatsDto}.cs`, auth records
in `DTOs/Auth/AuthResponses.cs` and account data in `DTOs/Users/UserInfoDto.cs`.
Market maps allow absent keys because queries select one or all markets.
Other finite dictionary keys and string literals follow the stats application
and documented JSON. C# `long` response fields arrive as JSON numbers.
Route and query IDs accept decimal strings for values beyond JavaScript's safe
integer range so those requests retain their precision.

## Consequences

Unit tests and the TypeScript checker compare DTO keys with local API captures
and check representative nulls. Update the types and fixtures when the API
contract changes.

Known limitation: response IDs and counts are parsed as JavaScript numbers. A
registro ID or count above 2^53 − 1 (9007199254740991) loses precision when the
response is parsed, and links, compare selectors and follow-up requests built
from it can point at a different registro. Supporting such values requires the
API to send them as strings or the BFF to parse JSON with big-integer support.
