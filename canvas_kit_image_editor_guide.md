# Image Editing and Saving with CanvasKit

`@geekybones/canvas-kit` is a modular, high-performance canvas runtime built on top of [PixiJS v8](https://pixijs.com). It provides a full set of tools to construct interactive editors, supporting shapes, vector text, layering, snapping, history (undo/redo), and exporting.

This guide details how to implement an image editor where users can load images, apply overlays (text, shapes), transform elements, and save the final edited output.

---

## 1. Editor Architecture

The editor is built around the `CanvasKit` runtime. Extensions are enabled modularly to add features like selection handlers, history, snapping, and exporting.

```mermaid
graph TD
    User([User Interface]) -->|User Interactions| UI[HTML Overlay / Buttons]
    UI -->|API Commands| CK[CanvasKit Instance]
    CK -->|Renders| Canvas[PixiJS HTMLCanvasElement]
    
    subgraph Extensions [CanvasKit Extensions]
        EX[Export Extension]
        HS[History Extension]
        IN[Interaction Extension]
        SE[Serialization Extension]
        SN[Snap Extension]
    end
    
    CK --- Extensions
    
    subgraph Elements [Canvas Elements]
        IMG[Image Element]
        TXT[Text Element / Mesh Vector Text]
        SHP[Shapes: Rect, Circle, Star, Line]
    end
    
    CK -->|Manages| Elements
```

---

## 2. Initialization & Configuration

To initialize the canvas editor, mount it to a container element and pass configuration options.

```ts
import { CanvasKit } from '@geekybones/canvas-kit';

const container = document.getElementById('canvas-container') as HTMLElement;

const canvas = new CanvasKit(container, {
  width: 800,
  height: 600,
  backgroundColor: '#f1f5f9', // slate-100 background
  constrainToCanvas: true,    // Prevent elements from being dragged out of bounds
  extensions: {
    history: true,           // Enables Undo / Redo
    interaction: true,       // Enables Selection, drag, resize, rotate, copy/paste
    layering: true,          // Z-index management
    serialization: true,     // Saves & restores canvas state to/from JSON
    export: true,            // Generates PNG / base64 outputs
    grid: {                  // Optional: grid background
      cellSize: 20,
      visible: false,
    },
    snap: {                  // Optional: snapping to grid and other elements
      grid: true,
      objects: true,
      edges: true,
      threshold: 8,
    },
    camera: true,            // Optional: panning and zoom controls
  },
});

// Wait for PixiJS to load and renderers to configure
await canvas.ready;
```

---

## 3. Working with Images

Images in `CanvasKit` are loaded as `ImageElement` instances. You can load external URLs, local file assets, or local user uploads using base64/Object URLs.

### 3.1. Loading and Adding an Image
```ts
import { Image } from '@geekybones/canvas-kit';

// Create the image element
const imageElement = Image.create({
  id: 'background-photo',   // Unique identifier
  type: 'image',
  src: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5', // URL or base64 data-URI
  x: 100,
  y: 100,
  width: 400,
  height: 300,
  tint: '#ffffff',          // Color hex or number (e.g. 0xffffff) for color filters
});

// Add it to the canvas
const elementId = await canvas.add(imageElement);
```

### 3.2. Local Image Uploads (HTML `<input>`)
To let users edit their own images from their local machine:
```ts
const fileInput = document.getElementById('file-upload') as HTMLInputElement;

fileInput.addEventListener('change', (event) => {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async (e) => {
    const base64Src = e.target?.result as string;

    const uploadedImage = Image.create({
      id: `img-${Date.now()}`,
      type: 'image',
      src: base64Src,
      x: 50,
      y: 50,
      width: 500, // or calculate based on image aspect ratio
      height: 350,
    });

    await canvas.add(uploadedImage);
  };
  reader.readAsDataURL(file);
});
```

### 3.3. Editing Image Properties
You can programmatically position, rotate, or tint images.
```ts
// Update scale, rotation or tint of a specific element
await canvas.update('background-photo', {
  x: 150,
  y: 120,
  rotationDeg: 45, // Rotate by 45 degrees
  tint: '#ffcccc',  // Apply a red tint overlay
});
```

---

## 4. Overlaying Elements (Text & Shapes)

You can overlay labels, captions, vectors, or bounding regions.

### 4.1. Overlaying Text (Raster & Vector Mesh Effects)
`CanvasKit` has a powerful vector text layout engine supporting meshes and curvatures.

```ts
import { Text } from '@geekybones/canvas-kit';

const headingText = Text.create({
  id: 'title-overlay',
  type: 'text',
  text: 'SUMMER VIBES',
  x: 200,
  y: 80,
  fontSize: 48,
  fontWeight: '800',
  fill: '#ff4500',
  fontFamily: 'Inter',
  align: 'center',
  effect: {
    type: 'Curved', // Curved text wrapper mesh
    intensity: 0.5,
  }
});

await canvas.add(headingText);
```

### 4.2. Drawing Shapes
You can overlay frames, rectangles, circles, or stars.

```ts
import { Shape } from '@geekybones/canvas-kit';

// Draw an overlay banner frame
const banner = Shape.create(Shape.Rectangle, {
  id: 'text-bg-banner',
  x: 150,
  y: 70,
  width: 300,
  height: 80,
  fill: '#000000',
  fillAlpha: 0.6, // Semi-transparent black background
  borderRadius: 12,
});

await canvas.add(banner);
```

---

## 5. Saving and Exporting Works

Saving can be done in two ways: **Exporting to a flat image file** (PNG/JPG) or **Serializing to a JSON state** to load and resume editing later.

### 5.1. Exporting to PNG/Base64 (Saving to Disk)
The `export` extension renders the canvas content to a base64 string or an image blob. It supports standard, HD, and ultra resolutions.

```ts
// Options: standard (1x resolution), hd (2x), ultra (4x)
const renderOptions = {
  quality: 'hd' as const,       // Doubles resolution for high quality prints
  mode: 'viewport' as const,    // Exports the viewport ('content' renders bounding box of elements)
  antialias: true,
  backgroundColor: '#f1f5f9',
};

// Render as a base64 string
const base64Image = await canvas.export.render('base64', renderOptions);

// Render as a Blob (ideal for file downloads or uploads to a server)
const imageBlob = await canvas.export.render('png', renderOptions) as Blob;

// Trigger download in browser
const downloadUrl = URL.createObjectURL(imageBlob);
const link = document.createElement('a');
link.download = 'edited-image.png';
link.href = downloadUrl;
link.click();
URL.revokeObjectURL(downloadUrl);
```

### 5.2. Saving and Restoring Editor State (JSON Serialization)
To save progress so that users can come back and edit individual layers:

```ts
// Save layout state to database/localStorage
const sceneState = canvas.serializer.serialize();
localStorage.setItem('saved_editor_scene', JSON.stringify(sceneState));

// Restore layout state later
const savedScene = localStorage.getItem('saved_editor_scene');
if (savedScene) {
  const elementsJson = JSON.parse(savedScene);
  await canvas.serializer.replace(elementsJson);
}
```

---

## 6. History and Workspace Controls

Here are quick APIs for canvas utility operations:

| Action | API Call | Description |
|---|---|---|
| **Undo** | `await canvas.history.undo();` | Reverts the last state change. |
| **Redo** | `await canvas.history.redo();` | Re-applies the next state change. |
| **Check Undo State** | `canvas.history.canUndo();` | Returns `true` if there are actions to undo. |
| **Check Redo State** | `canvas.history.canRedo();` | Returns `true` if there are actions to redo. |
| **Select Element** | `canvas.interaction.select('element-id');` | Highlights a single element. |
| **Get Selection** | `canvas.interaction.getSelectedIds();` | Returns list of currently selected IDs. |
| **Z-Order Front** | `canvas.layer.bringToFront('element-id');` | Moves element to top layer stack. |
| **Z-Order Back** | `canvas.layer.sendToBack('element-id');` | Moves element to bottom layer stack. |
| **Zoom Canvas** | `canvas.camera.setZoom(1.5);` | Focuses the screen camera to 150% zoom. |
| **Clear Canvas** | `canvas.clear();` | Clears all elements from the scene. |

---

## 7. Premium Full HTML Boilerplate Template

Here is a ready-to-run, styled image editor template that you can create as `index.html` and compile with Vite. It incorporates loading local files, overlaying shapes and text, undo/redo buttons, and downloading the finalized HD output.

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>CanvasKit Image Editor</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;600;800&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg-dark: #0f172a;
      --bg-card: #1e293b;
      --accent: #6366f1;
      --accent-hover: #4f46e5;
      --text: #f8fafc;
      --text-muted: #94a3b8;
    }

    body {
      margin: 0;
      font-family: 'Outfit', sans-serif;
      background-color: var(--bg-dark);
      color: var(--text);
      display: flex;
      flex-direction: column;
      height: 100vh;
      overflow: hidden;
    }

    header {
      padding: 16px 24px;
      background-color: var(--bg-card);
      border-bottom: 1px solid #334155;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    h1 {
      margin: 0;
      font-size: 20px;
      font-weight: 600;
      letter-spacing: -0.5px;
    }

    .main-layout {
      display: flex;
      flex: 1;
      overflow: hidden;
    }

    /* Left panel for tools */
    .sidebar {
      width: 280px;
      background-color: var(--bg-card);
      border-right: 1px solid #334155;
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .section-title {
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 1px;
      color: var(--text-muted);
      margin-bottom: 8px;
      font-weight: 600;
    }

    .btn {
      background-color: #334155;
      color: var(--text);
      border: none;
      padding: 10px 14px;
      border-radius: 8px;
      font-weight: 600;
      font-size: 14px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      transition: all 0.2s ease;
    }

    .btn:hover {
      background-color: #475569;
    }

    .btn-primary {
      background-color: var(--accent);
    }

    .btn-primary:hover {
      background-color: var(--accent-hover);
    }

    .btn-group {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }

    input[type="file"] {
      display: none;
    }

    /* Canvas editor container */
    .editor-viewport {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      background-color: #0b0f19;
      position: relative;
      padding: 40px;
      overflow: auto;
    }

    #canvas-container {
      background-color: #ffffff;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
      border-radius: 8px;
      overflow: hidden;
    }

    .control-row {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    label {
      font-size: 13px;
      color: var(--text-muted);
    }

    input, select {
      background-color: #0f172a;
      border: 1px solid #334155;
      padding: 8px 12px;
      border-radius: 6px;
      color: var(--text);
      font-family: inherit;
    }
  </style>
</head>
<body>

  <header>
    <h1>📸 CanvasKit Studio</h1>
    <div style="display: flex; gap: 10px;">
      <button class="btn" id="btn-undo">↩ Undo</button>
      <button class="btn" id="btn-redo">↪ Redo</button>
      <button class="btn btn-primary" id="btn-export">💾 Save HD Output</button>
    </div>
  </header>

  <div class="main-layout">
    <div class="sidebar">
      
      <!-- Upload Section -->
      <div class="control-row">
        <div class="section-title">Image Loader</div>
        <label for="img-file" class="btn btn-primary">➕ Load Image</label>
        <input type="file" id="img-file" accept="image/*">
      </div>

      <!-- Add Overlays -->
      <div class="control-row">
        <div class="section-title">Add Element</div>
        <div class="btn-group">
          <button class="btn" id="btn-add-text">📝 Text</button>
          <button class="btn" id="btn-add-rect">⏹ Rect</button>
        </div>
      </div>

      <!-- Selected Element Properties -->
      <div class="control-row" id="properties-panel" style="margin-top: 20px;">
        <div class="section-title">Properties</div>
        <div class="control-row" style="margin-bottom: 12px;">
          <label for="prop-tint">Tint Overlay</label>
          <input type="color" id="prop-tint" value="#ffffff">
        </div>
        <div class="control-row">
          <label for="prop-opacity">Opacity</label>
          <input type="range" id="prop-opacity" min="0" max="100" value="100">
        </div>
      </div>

    </div>

    <!-- Canvas area -->
    <div class="editor-viewport">
      <div id="canvas-container"></div>
    </div>
  </div>

  <script type="module">
    import { CanvasKit, Image, Shape, Text } from '@geekybones/canvas-kit';

    const container = document.getElementById('canvas-container');
    
    // Initialize canvas Kit runtime
    const canvas = new CanvasKit(container, {
      width: 800,
      height: 600,
      backgroundColor: '#ffffff',
      constrainToCanvas: true,
      extensions: {
        history: true,
        interaction: true,
        layering: true,
        serialization: true,
        export: true,
        snap: true
      }
    });

    await canvas.ready;

    let selectedElementId = null;

    // Listen for element selection
    canvas.on('element:selected', (ids) => {
      if (Array.isArray(ids)) {
        selectedElementId = ids[0] || null;
      } else {
        selectedElementId = ids;
      }
      
      // Update properties controls matching selection
      if (selectedElementId) {
        const element = canvas.get(selectedElementId, true);
        if (element && element.options) {
          document.getElementById('prop-tint').value = element.options.tint || '#ffffff';
          document.getElementById('prop-opacity').value = (element.options.opacity !== undefined ? element.options.opacity * 100 : 100);
        }
      }
    });

    // 1. Upload/Load user image
    document.getElementById('img-file').addEventListener('change', (event) => {
      const file = event.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = async (e) => {
        const imageElement = Image.create({
          id: `img-${Date.now()}`,
          type: 'image',
          src: e.target.result,
          x: 150,
          y: 100,
          width: 500,
          height: 400
        });
        await canvas.add(imageElement);
      };
      reader.readAsDataURL(file);
    });

    // 2. Add Text overlays
    document.getElementById('btn-add-text').addEventListener('click', async () => {
      const overlayText = Text.create({
        id: `text-${Date.now()}`,
        type: 'text',
        text: 'Edit Me!',
        x: 350,
        y: 280,
        fontSize: 36,
        fontWeight: 'bold',
        fill: '#ffffff',
        stroke: '#000000',
        strokeWidth: 4,
        align: 'center'
      });
      await canvas.add(overlayText);
    });

    // 3. Add Rectangle Overlay
    document.getElementById('btn-add-rect').addEventListener('click', async () => {
      const overlayRect = Shape.create(Shape.Rectangle, {
        id: `rect-${Date.now()}`,
        x: 300,
        y: 200,
        width: 200,
        height: 100,
        fill: '#00ffcc',
        fillAlpha: 0.5,
        stroke: '#ffffff',
        strokeWidth: 2,
        borderRadius: 8
      });
      await canvas.add(overlayRect);
    });

    // 4. Update element properties on input
    document.getElementById('prop-tint').addEventListener('input', async (e) => {
      if (selectedElementId) {
        await canvas.update(selectedElementId, { tint: e.target.value });
      }
    });

    document.getElementById('prop-opacity').addEventListener('input', async (e) => {
      if (selectedElementId) {
        await canvas.update(selectedElementId, { opacity: parseFloat(e.target.value) / 100 });
      }
    });

    // 5. Undo & Redo buttons
    document.getElementById('btn-undo').addEventListener('click', async () => {
      if (canvas.history.canUndo()) {
        await canvas.history.undo();
      }
    });

    document.getElementById('btn-redo').addEventListener('click', async () => {
      if (canvas.history.canRedo()) {
        await canvas.history.redo();
      }
    });

    // 6. Export / Save the file
    document.getElementById('btn-export').addEventListener('click', async () => {
      const blob = await canvas.export.render('png', {
        quality: 'hd',
        mode: 'viewport',
        antialias: true
      });
      
      const link = document.createElement('a');
      link.download = `exported-editor-${Date.now()}.png`;
      link.href = URL.createObjectURL(blob);
      link.click();
      URL.revokeObjectURL(link.href);
    });
  </script>
</body>
</html>
```
