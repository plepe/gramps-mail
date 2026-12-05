#!/usr/bin/env node
const fs = require('fs')
const moment = require('moment')
const ArgumentParser = require('argparse').ArgumentParser
const nodemailer = require("nodemailer")
const yaml = require('js-yaml')
const async = require('async')

const loadDatabase = require('./src/loadDatabase.js')
const compileText = require('./src/compileText.js')

let events
let entities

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

const args = parser.parse_args()

const config = yaml.load(fs.readFileSync(args.config))

config.default = {
  days: 14,
  language: 'en',
  events: 'Birth,Death,Marriage',
  ...(config.default ?? {})
}

// Create a transporter using SMTP
const transporter = nodemailer.createTransport(config.smtp)
const mailCss = fs.readFileSync('mail.css')

loadDatabase (args.file, (err, data) => {
  if (err) {
    console.error(err)
    process.exit(1)
  }

  async.eachSeries(config.mails, (mail, done) => {
    const mailConfig = { ...config.default ?? {}, ...mail }
    run(data, mailConfig, done)
  })
})

function run (data, mailConfig, callback) {
  mailConfig.general = config.general

  compileText (data, mailConfig, (err, text, html) => {
    if (err) {
      console.error(err)
      return callback()
    }

    html += '<style>' + mailCss + '</style>'

    if (config.smtp.signature) {
      text += '-- \n' + config.smtp.signature
      html += '<span class="gmail_signature_prefix">-- </span><br>\n' +
        '<div class="gmail_signature" data-smartmail="gmail_signature">' + config.smtp.signature + '</div>'
    }

    transporter.sendMail({
      from: config.smtp.from, // sender address
      to: mailConfig.to, // list of recipients
      subject: "Kommende Jahrestage", // subject line
      text,
      html
    }, (err) => {
      if (err) {
        console.error(err)
      }

      callback()
    })
  })
}
