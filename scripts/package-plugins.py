"""Build the directory archives for ChatGPT and Claude, only on an explicit release request (docs/RELEASE.md)."""
from pathlib import Path
import argparse
import json
import re
import zipfile

ROOT = Path(__file__).resolve().parents[1]
NAME = "trialagents-feasibility"
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--output", type=Path, default=ROOT / "dist")
parser.add_argument("--host", choices=("chatgpt", "claude"), help="Build only this host's archive")
parser.add_argument("--browser-app-id", help="Build a private ChatGPT web test ZIP for this registered Feasibility app")
args = parser.parse_args()
if args.browser_app_id is not None:
    if args.host == "claude" or not re.fullmatch(r"(?:asdk_app_|connector_|templated_apps_)[A-Za-z0-9][A-Za-z0-9_-]*", args.browser_app_id):
        parser.error("--browser-app-id needs the registered ChatGPT app ID for the Feasibility endpoint")
    args.host = "chatgpt"
args.output.mkdir(parents=True, exist_ok=True)


def png(content):
    assert content.startswith(b"\x89PNG\r\n\x1a\n")


for host in ((args.host,) if args.host else ("chatgpt", "claude")):
    base = ROOT / "plugins" / host
    payload = {p.relative_to(base).as_posix(): p.read_bytes() for p in base.rglob("*") if p.is_file() and not p.is_symlink()}
    # Each package names only its own assistant (tests/naming.test.mjs checks the same files).
    other = rb"claude|anthropic" if host == "chatgpt" else rb"chatgpt|openai"
    for path, content in payload.items():
        assert path.endswith(".png") or not re.search(other, content, re.I), f"{path} names the other assistant"
    if host == "chatgpt":
        manifest = json.loads(payload["plugin.json"])
        extension = manifest["extensions"]["com.openai"]
        for key in ("composerIcon", "composerIconDark", "logo", "logoDark"):
            png(payload[extension["interface"][key].removeprefix("./")])
        assert extension["onboardingSkill"].removeprefix("./") in payload
        review = extension["review"]["test_cases"]
        assert len(review["positive"]) == 5 and len(review["negative"]) == 3, "exactly 5 positive and 3 negative cases"
        assert len(extension["interface"]["defaultPrompt"]) <= 3, "at most 3 prompts"
        assert extension["review"]["commerce"] is False, "commerce must be false"
        assert len(extension["interface"]["shortDescription"]) <= 30, "the subtitle has at most 30 characters"
        assert not re.search(r"€|\$|eur\b|price \d|\d+ ?(?:a|per) month", extension["review"]["commerce_description"], re.I), "the commerce description names no price"
        server = json.loads(payload["mcp.json"])["mcpServers"][NAME]
        assert server["url"] == "https://mcp.trialagents.com/feasibility/chatgpt" and server["type"] == "streamable-http"
        # The directory upload requires the OAuth endpoints (registration too, for dynamic client registration), those of the TrialAgents authorization server.
        auth = server["extensions"]["com.openai"]["auth"]
        assert auth["authorizationUrl"] == "https://intel.trialagents.com/oauth/feasibility/authorize" and auth["tokenUrl"] == "https://intel.trialagents.com/oauth/feasibility/token"
        assert auth["client"]["mode"] != "dcr" or auth["registrationUrl"] == "https://intel.trialagents.com/oauth/register"
        assert ".app.json" not in payload and "apps" not in extension
        target = "chatgpt-submission"
        if args.browser_app_id is not None:
            # The private browser test: the manifest names the registered app instead of the portable connection.
            target = "chatgpt-browser"
            del payload["mcp.json"]
            extension["apps"] = "./.app.json"
            for key in ("test_cases", "prompts"):
                extension["review"].pop(key, None)
            payload[".app.json"] = (json.dumps({"apps": {NAME: {"id": args.browser_app_id, "required": True}}}, indent=2) + "\n").encode()
            payload["plugin.json"] = (json.dumps(manifest, indent=2, ensure_ascii=False) + "\n").encode()
    else:
        manifest = json.loads(payload[".claude-plugin/plugin.json"])
        assert manifest["icon"].startswith("./"), "the directory reads icon as a ./ path from the plugin root"
        png(payload[manifest["icon"][2:]])
        assert json.loads(payload[".mcp.json"])["mcpServers"][NAME] == {"type": "http", "url": "https://mcp.trialagents.com/feasibility/claude"}
        assert "skills/feasibility/SKILL.md" in payload
        listing = json.loads((ROOT / ".claude-plugin" / "marketplace.json").read_bytes())
        assert listing["plugins"][0]["version"] == manifest["version"]
        target = "claude"
    destination = args.output / f"{NAME}-{target}-{manifest['version']}.zip"
    with zipfile.ZipFile(destination, "w") as archive:
        for name, content in sorted(payload.items()):
            item = zipfile.ZipInfo(name, (2026, 12, 6, 0, 0, 0))
            item.external_attr = 0o100644 << 16
            archive.writestr(item, content, compress_type=zipfile.ZIP_DEFLATED)
    with zipfile.ZipFile(destination) as archive:
        assert archive.testzip() is None
    print(destination)
