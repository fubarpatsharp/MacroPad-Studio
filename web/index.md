# MacroPad Studio

A free visual editor for 12-key USB macro pads with 2 or 3 knobs (USB ID 1189:8840, WCH CH552G/CH57x). It runs in the browser at https://macropad.fubarpatsharp.art/ and needs no drivers.

## What it does

- Sets what each of the 12 keys and up to 3 knobs does, on 3 hardware layers
- Supports shortcuts, typed phrases, macros of up to 27 keystrokes, media controls and mouse actions
- Sets LED color and effect per layer, with a live preview
- Reads the current layout from the pad and flashes a new one to its memory
- Imports and exports layouts as JSON

Connecting to a pad needs a Chromium desktop browser (Chrome, Edge, Brave, Opera). Other browsers can design, preview and export.

## Layout file

```json
{
  "layers": {
    "1": {
      "led": {"color": "blue", "effect": "static"},
      "delay": 40,
      "key1": "ctrl+c",
      "key2": ["ctrl+a", "backspace"],
      "key3": "git status",
      "knob1_left": "volume_down",
      "knob1_press": "mute",
      "knob1_right": "volume_up"
    }
  }
}
```

- **Layers:** `1`, `2`, `3`
- **Controls:** `key1` to `key12`; `knob1` to `knob3`, each with `_left`, `_press` and `_right`
- **Modifiers:** `ctrl`, `shift`, `alt`, `meta`
- **Media:** `play_pause`, `next_track`, `prev_track`, `volume_up`, `volume_down`, `mute`
- **Mouse:** `lclick`, `rclick`, `mclick`, `wheel_up`, `wheel_down`
- **Disabled:** `none`
- **LED colors:** `off`, `red`, `orange`, `yellow`, `green`, `cyan`, `blue`, `purple`
- **LED effects:** `off`, `static`, `sweep`, `cascade`, `white_flash`
- **Delay:** 0 to 1000 ms between macro keystrokes

## Agent tools (WebMCP)

Where the browser supports WebMCP, the page registers `get_layout`, `list_options`, `set_binding`, `set_lighting` and `set_macro_delay`. They change the on-screen layout only. Writing to the physical pad requires the user to click "Flash to Pad".

## Credits and contact

- Web Studio: [Ruslan Parkhomenko (fubarpatsharp)](https://fubarpatsharp.art/)
- Original protocol reverse engineering and Python core: [Mikhail Slyusarev](https://github.com/mikhailvs/macropad)
- Source code: https://github.com/fubarpatsharp/MacroPad-Studio
- Email: hi@fubarpatsharp.art
- [About](https://macropad.fubarpatsharp.art/about.html) · [Privacy and terms](https://macropad.fubarpatsharp.art/legal.html)
