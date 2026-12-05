const fs = require('fs')
const zlib = require('zlib')
const jsdom = require("jsdom")
const { JSDOM } = jsdom

module.exports = function loadDatabase (filename, callback) {
  fs.readFile(filename, (err, body) => {
    body = zlib.gunzip(body, (err, body) => {
      run(body, callback)
    })
  })
}

function run (body, callback) {
  const events = {}
  const entities = {}

  const dom = new JSDOM(body, {
    contentType: 'application/xml'
  })
  const document = dom.window.document

  Array.from(document.getElementsByTagName('event')).forEach(event => {
    const type = getTextContent(event, 'type')

    events[event.getAttribute('handle')] = {
      handle: event.getAttribute('handle'),
      type,
      date: getAttribute(event, 'dateval', 'val')
    }
  })

  Array.from(document.getElementsByTagName('person')).forEach(person => {
    const item = {
      id: person.getAttribute('id'),
      type: person.tagName,
      handle: person.getAttribute('handle'),
      name: getPersonName(person),
      events: []
    }

    Array.from(person.querySelectorAll('eventref')).forEach(eventref => {
      const eventId = eventref.getAttribute('hlink')
      const event = events[eventId]

      if (eventref.getAttribute('role') === 'Primary') {
        item.events.push(eventId)
      }

      if (event.type === 'Death') {
        item.deceased = true
      }
    })

    entities[person.getAttribute('handle')] = item
  })

  Array.from(document.getElementsByTagName('family')).forEach(family => {
    let person0 = family.querySelector('mother')
    if (person0) {
      person0 = person0.getAttribute('hlink')
    }

    let person1 = family.querySelector('father')
    if (person1) {
      person1 = person1.getAttribute('hlink')
    }

    const item = {
      id: family.getAttribute('id'),
      type: family.tagName,
      handle: family.getAttribute('handle'),
      peopleUp: [],
      peopleDown: [],
      name: formatName(entities[person0]) + ' & ' + formatName(entities[person1]),
      events: []
    }

    if (person0) {
      item.peopleUp.push(person0)
    }
    if (person1) {
      item.peopleUp.push(person1)
    }

    item.peopleDown = Array.from(family.querySelectorAll('childref')).map(childref => childref.getAttribute('hlink'))

    Array.from(family.querySelectorAll('eventref')).forEach(eventref => {
      const eventId = eventref.getAttribute('hlink')
      const event = events[eventId]

      if (eventref.getAttribute('role') === 'Family') {
        item.events.push(eventId)
      }

      if (event.type === 'Divorce') {
        item.divorced = true
      }
    })

    entities[family.getAttribute('handle')] = item
  })

  callback(null, { entities, events })
}

function getTextContent (item, selector) {
  const value = item.querySelector(selector)
  if (value) {
    return value.textContent
  }
}

function getAttribute (item, selector, attribute) {
  const value = item.querySelector(selector)
  if (value) {
    return value.getAttribute(attribute)
  }
}

function getPersonName (person) {
  const nameValue = person.querySelector('name')
  return (getTextContent(nameValue, 'first') ?? '?') + ' ' + getTextContent(nameValue, 'surname')
}

function formatName (person) {
  if (!person) {
    return '?'
  }

  let result = person.name

  if (person.deceased) {
    result += ' †'
  }

  return result
}
