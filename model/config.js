import fs from "node:fs"
import _ from "lodash"
import YAML from "yaml"
import chokidar from "chokidar"
import Base from "./base.js"

class RConfig extends Base {
  constructor(e) {
    super(e)
    this.pluginRoot = `./plugins/${RConfig.pluginName}`
    this.defaultConfigPath = `${this.pluginRoot}/defSet/`
    this.userConfigPath = `${this.pluginRoot}/config/`
    this.watchers = new Map()
    this.initUserConfig()
  }

  getConfig(name) {
    return this.getYaml(name)
  }

  getField(name, field) {
    return this.getConfig(name)[field]
  }

  getDefaultConfig(name) {
    return this.readYaml(this.getDefaultFilePath(name)) ?? {}
  }

  getUserConfig(name) {
    return this.readYaml(this.getUserFilePath(name)) ?? {}
  }

  updateField(name, field, value) {
    const config = this.getUserConfig(name)
    const defaults = this.getDefaultConfig(name)
    if (_.isEqual(value, defaults[field])) delete config[field]
    else config[field] = value
    logger.mark(`[R插件][修改配置项][${name}][${field}]修改为：${value}`)
    this.saveUserConfig(name, config)
  }

  deleteField(name, field) {
    const config = this.getUserConfig(name)
    delete config[field]
    this.saveUserConfig(name, config)
  }

  getYaml(name, isWatch = true) {
    const defaults = this.readYaml(this.getDefaultFilePath(name)) ?? {}
    const user = this.readYaml(this.getUserFilePath(name)) ?? {}
    if (isWatch) this.watch(name)
    return { ...defaults, ...user }
  }

  getDefaultFilePath(name) {
    return `${this.defaultConfigPath}${name}.yaml`
  }

  getUserFilePath(name) {
    return `${this.userConfigPath}${name}.yaml`
  }

  readYaml(file) {
    if (!fs.existsSync(file)) return undefined
    try {
      const data = YAML.parse(fs.readFileSync(file, "utf8"))
      return data ?? {}
    } catch (err) {
      logger.error(`[R插件][配置文件]：读取 ${file} 失败，${err.message}`)
      return undefined
    }
  }

  initUserConfig() {
    fs.mkdirSync(this.userConfigPath, { recursive: true })
    if (!fs.existsSync(this.defaultConfigPath)) return

    for (const file of fs.readdirSync(this.defaultConfigPath)) {
      if (!file.endsWith(".yaml")) continue
      const userFile = `${this.userConfigPath}${file}`
      if (!fs.existsSync(userFile)) fs.copyFileSync(`${this.defaultConfigPath}${file}`, userFile)
    }
  }

  watch(name) {
    if (this.watchers.has(name)) return
    const watcher = chokidar.watch([this.getDefaultFilePath(name), this.getUserFilePath(name)], { ignoreInitial: true })
    watcher.on("change", file => {
      logger.mark(`[R插件][配置文件]：${name} 已更新，${file}`)
    })
    watcher.on("error", err => {
      logger.error(`[R插件][配置文件]：监听 ${name} 失败，${err.message}`)
    })
    this.watchers.set(name, watcher)
  }

  saveUserConfig(name, data) {
    const file = this.getUserFilePath(name)
    fs.mkdirSync(this.userConfigPath, { recursive: true })
    const header = `# 用户配置：只写需要覆盖 defSet/${name}.yaml 的字段\n`
    fs.writeFileSync(file, _.isEmpty(data) ? header : `${header}${YAML.stringify(data)}`, "utf8")
  }
}

export default new RConfig()
