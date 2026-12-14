# Lviv Power Outages

A [Raycast](https://raycast.com) extension that tracks power outages in Lviv region from Львівобленерго (LOE) ([poweron.loe.lviv.ua](https://poweron.loe.lviv.ua/)).

![Power Outage widget](media/widget.png)

## Features

### Power Outage widget

Today's and tomorrow's outages for your group, side by side:

- a countdown to the next change: red while the power is off, green while it's on;
- every outage with its time and length;
- current outages at your address that aren't in the schedule (emergency outages, planned work, switching),
  marked with ⚠: red for emergencies, orange otherwise. While one lasts, the countdown runs to the expected
  restoration.

### Set My Address

Pick your community, city, street and building from searchable lists. The form shows the building's outage group
and any current outages there, and saves the address for the widget.

### Outage Schedule

The hourly outage schedule for every group for today and tomorrow, the official schedule image as
LOE publishes it.

## Setup

1. Run **Set My Address** and save your address.
2. Add the **Power Outage** widget.

The **Outage Group** preference is **By Address** by default. Pick a group (1.1–6.2) there instead to follow it
without an address; current outages are then not checked.

The **Language** preference switches the widget and commands between English (default) and Ukrainian.

## Data

- Schedules: `api.loe.lviv.ua` (the hourly schedule published on poweron.loe.lviv.ua).
- Addresses, groups and current outages: `power-api.loe.lviv.ua`.

Both are public APIs of the site; no account or key is needed. Your address is kept only in Raycast's local storage.
