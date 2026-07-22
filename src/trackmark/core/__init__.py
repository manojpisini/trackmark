"""Trailmark core, in dependency order: base -> plan -> gitinfo -> state -> install -> commands -> mcp -> cli.
Each module star-imports the one before it, so a name is always available where it is used."""
