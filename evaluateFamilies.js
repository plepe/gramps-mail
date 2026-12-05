#!/usr/bin/env node
const fs = require('fs')
const ArgumentParser = require('argparse').ArgumentParser
const yaml = require('js-yaml')

const loadDatabase = require('./src/loadDatabase.js')
const evaluateFamilies = require('./src/evaluateFamilies.js')

const parser = new ArgumentParser({
  add_help: true,
  description: 'Liest einen Gramps-XML Export und kreiert einen Text mit den nächsten Jahrestagen'
})

parser.add_argument('file', {
  help: 'Pfad einer gramps Datei',
})

parser.add_argument('-c', '--config', {
  help: 'Config-File',
  default: 'config.yaml'
})

parser.add_argument('select', {
  help: 'select certain people from the database (default: all).',
})

const args = parser.parse_args()

const config = yaml.load(fs.readFileSync(args.config))

loadDatabase (args.file, (err, data) => {
  if (err) {
    console.error(err)
    process.exit(1)
  }

  const list = evaluateFamilies(data.entities, args.select.split(','))

  Object.values(data.entities).forEach(item => {
    console.log((list.includes(item.id) ? '✓' : ' ') + ' ' + item.name + ' (' + item.id + ')')
  })
})
