# set-task

`/set-task <name>` sets the header `x-litellm-tags: task:<name>` in `ANTHROPIC_CUSTOM_HEADERS` for the running
Claude Code session, so LiteLLM can attribute the API spend of the following requests to that task. Other headers
in the variable are kept. `/set-task` without an argument removes the tag again. The command prints the resulting
headers, with credential-looking values masked.

Under an organization's managed settings, only a plugin the organization enables there may change
`ANTHROPIC_CUSTOM_HEADERS`; installed by hand, the command reports that the write was refused.

## Install

Managed settings (organization admin):

```json
{
  "extraKnownMarketplaces": {
    "rmdata-plugins": { "source": { "source": "github", "repo": "rmdatatechnology/claude-plugins" } }
  },
  "enabledPlugins": { "set-task@rmdata-plugins": true }
}
```

By hand, at the prompt of a terminal session:

```
/plugin install set-task --marketplace rmdatatechnology/claude-plugins
```
