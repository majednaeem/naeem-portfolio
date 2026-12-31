# Majedul Islam Naeem · Portfolio

<p align="center">
  <a href="https://majednaeem.github.io/naeem-portfolio/"><img src="https://img.shields.io/badge/Live_site-Visit-1a56d6?style=for-the-badge&logo=googlechrome&logoColor=white"/></a>
  <img src="https://img.shields.io/badge/GitHub_Pages-deployed-222?style=for-the-badge&logo=github"/>
</p>

<p align="center"><img src="screenshots/home.jpg" alt="Portfolio home page" width="820"/></p>

My personal portfolio: robotics, IoT and embedded hardware projects, the competitions I've taken part in,
awards, and volunteering.

**Live site:** https://majednaeem.github.io/naeem-portfolio/

## Sections

| Section | What's there |
|---|---|
| Home | A 3D line follower that really follows the line, with live speed and steering controls |
| About | Who I am, with key numbers |
| Skills | The robot taken apart, one skill per part |
| Projects | Six projects in plain words, each with a labelled 3D model |
| Volunteering | Eight community activities on one 3D island |
| Journey | Experience and education |
| Awards | Competitions by year, with photos, plus press coverage |
| Contact | How to reach me |

## Tech

- Plain HTML, CSS and JavaScript, no framework and no build step
- [three.js](https://threejs.org) 0.170 for 3D, stored in `vendor/` as a single script. All models are built in code
- Scenes draw only while on screen, respect "reduce motion", and fall back to plain lists without WebGL
- Deployed automatically to **GitHub Pages** by [`.github/workflows/static.yml`](.github/workflows/static.yml) on every push to `main`

| File | What it does |
|---|---|
| `index.html` | All the text on the site |
| `css/style.css` | Colours, type and layout |
| `assets/awards/` | Award photos, named `<award>-<number>.jpg` |
| `js/sim.js` | Track, IR sensors and the steering controller |
| `js/models.js` | The 3D models |
| `js/stages.js` | The animated scenes |
| `js/main.js` | Menu, scrolling, robot controls, email form |

## Run locally

Open `index.html` in a browser.
