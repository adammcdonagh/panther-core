# Panther Plugin Extensions

Plugins are npm packages loaded explicitly by the console or server. They run
with the permissions of the service, so only install plugins you trust.

## Configuration

List a package in each service that should load it. An optional `config` value
is passed to the plugin; the plugin decides how to interpret it.

Console `config.yml`:

```yaml
plugins:
  - package: panther-example-plugin
    config: /etc/panther/example.yml
```

Server `server.ini`:

```ini
plugins = [{"package":"panther-example-plugin","config":"/etc/panther/example.yml"}]
```

## Plugin contract

Export a plugin object directly or export `configure({ configFile, packageName })`
that returns one:

```js
module.exports.configure = ({ configFile, packageName }) => ({
  name: packageName,
  applyConsole(context) {
    // Register console extensions.
  },
  applyServer(context, callback) {
    // Register server extensions, then report completion.
    callback(null);
  },
});
```

Hooks are optional. `applyConsole` runs before Express is created and receives
`Field`, `SocketIO`, `config`, `logger`, and `registerAdminSection(section)`.
An admin section can contain `id`, `title`, `help`, `containerId`, `html`, or
`template` and `locals`. Templates are rendered with the console config.

`applyServer` runs after alert definitions are loaded and before the alert
schema is registered. It receives `alerts`, `mongoose`, `nconf`, and `logger`,
and must call its callback with any error. Database migrations should use the
existing `migrate-mongo` mechanism; plugin-specific schema extensions and SSO
are not part of this framework.

## Install at build time

Add a pinned, installable plugin package to the dependencies of each service
that loads it and commit the resulting manifest and root `package-lock.json`
in your deployment's source tree. For example:

```sh
npm install --workspace=oa-event-console --save-exact panther-example-plugin@1.2.3
npm install --workspace=oa-event-server --save-exact panther-example-plugin@1.2.3
npm ci
npm run build
```

A Git dependency can instead be specified with an immutable commit SHA; keep
the resulting lockfile. Prefer published packages or tarballs containing their
compiled runtime files: the Docker builder uses `npm ci --ignore-scripts`.
Make plugin configuration and any required config files available to the
service as well.

For Docker, build from the same source tree and lockfile using
`npm run build:docker`. The builder installs the locked dependencies, and the
service images copy their installed dependencies from it. Configure each
service to load the installed package as above. Rebuild the images whenever
plugin dependencies change; no repositories are cloned or packages installed
when a container starts.
