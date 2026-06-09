import React, { useEffect, useRef, useState } from 'react';
import { CanvasKit, Image, Shape, Text } from '@geekybones/canvas-kit';
import styles from './App.module.css';

export default function App() {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);

  // Synchronized canvas states
  const [canvasReady, setCanvasReady] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [selectedElement, setSelectedElement] = useState(null);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);

  // Canvas Settings (controlled states)
  const [canvasWidth, setCanvasWidth] = useState(800);
  const [canvasHeight, setCanvasHeight] = useState(600);
  const [canvasBg, setCanvasBg] = useState('#ffffff');

  // Snapping and Grid
  const [snapGrid, setSnapGrid] = useState(true);
  const [snapObjects, setSnapObjects] = useState(true);
  const [snapEdges, setSnapEdges] = useState(true);
  const [showGrid, setShowGrid] = useState(false);

  // Active toolbar tab
  const [activeTab, setActiveTab] = useState('media');

  // Initialize CanvasKit
  useEffect(() => {
    if (!containerRef.current) return;

    let destroyed = false;
    const canvas = new CanvasKit(containerRef.current, {
      width: canvasWidth,
      height: canvasHeight,
      backgroundColor: canvasBg,
      constrainToCanvas: true,
      extensions: {
        history: true,
        interaction: true,
        layering: true,
        serialization: true,
        export: true,
        camera: {
          wheelZoom: true,
          minZoom: 0.1,
          maxZoom: 5,
        },
        grid: {
          cellSize: 20,
          visible: showGrid,
          minorLineColor: 0xe2e8f0,
          majorLineColor: 0xcbd5e1,
        },
        snap: {
          grid: snapGrid,
          objects: snapObjects,
          edges: snapEdges,
          threshold: 8,
        },
      },
    });

    canvas.ready.then(() => {
      if (destroyed) {
        canvas.destroy();
        return;
      }
      canvasRef.current = canvas;
      setCanvasReady(true);

      // Event Listeners to sync canvas state back to React
      const syncSelection = (ids) => {
        const id = Array.isArray(ids) ? ids[0] : ids;
        setSelectedId(id || null);
        if (id) {
          const el = canvas.get(id);
          setSelectedElement(el || null);
        } else {
          setSelectedElement(null);
        }
      };

      const syncUpdate = (id) => {
        setCanUndo(canvas.history.canUndo());
        setCanRedo(canvas.history.canRedo());
        if (id === canvas.interaction.getSelectedIds()[0]) {
          const el = canvas.get(id);
          setSelectedElement(el || null);
        }
      };

      const syncHistory = () => {
        setCanUndo(canvas.history.canUndo());
        setCanRedo(canvas.history.canRedo());
      };

      const syncCamera = (state) => {
        setZoomLevel(state.zoom);
      };

      canvas.on('element:selected', syncSelection);
      canvas.on('element:updated', syncUpdate);
      canvas.on('element:transforming', syncUpdate);
      canvas.on('history:changed', syncHistory);
      canvas.on('camera:changed', syncCamera);

      // Add a default welcome text
      Text.create({
        id: 'welcome-text',
        type: 'text',
        text: 'Drag & Drop your Image here',
        x: 200,
        y: 280,
        fontSize: 32,
        fontWeight: '600',
        fill: '#94a3b8',
        align: 'center',
      }).then((welcome) => {
        canvas.add(welcome);
      });
    });

    return () => {
      destroyed = true;
      if (canvasRef.current) {
        canvasRef.current.destroy();
      }
    };
  }, []);

  // Update canvas background, snapping & grid configurations when React settings change
  useEffect(() => {
    if (!canvasRef.current) return;
    canvasRef.current.configure({
      backgroundColor: canvasBg,
    });
    const snap = canvasRef.current.snap;
    if (snap) {
      snap.configure({
        grid: snapGrid,
        objects: snapObjects,
        edges: snapEdges,
      });
    }
    const grid = canvasRef.current.grid;
    if (grid) {
      grid.setVisible(showGrid);
    }
  }, [canvasBg, snapGrid, snapObjects, snapEdges, showGrid]);

  // Handle Canvas Resize
  const handleDimensionChange = (width, height) => {
    setCanvasWidth(width);
    setCanvasHeight(height);
    if (canvasRef.current) {
      canvasRef.current.resize(width, height);
    }
  };

  // Add Elements
  const handleAddText = async (textVal = 'Hello World', options = {}) => {
    if (!canvasRef.current) return;
    const txt = await Text.create({
      id: `text-${Date.now()}`,
      type: 'text',
      text: textVal,
      x: canvasWidth / 2 - 100,
      y: canvasHeight / 2 - 20,
      fontSize: 36,
      fontWeight: 'bold',
      fill: '#1e293b',
      align: 'center',
      ...options,
    });
    await canvasRef.current.add(txt);
  };

  const handleAddShape = async (shapeType, customOptions = {}) => {
    if (!canvasRef.current) return;
    let shape;
    if (shapeType === 'rect') {
      shape = Shape.create(Shape.Rectangle, {
        id: `rect-${Date.now()}`,
        x: canvasWidth / 2 - 100,
        y: canvasHeight / 2 - 75,
        width: 200,
        height: 150,
        fill: '#4f46e5',
        borderRadius: 8,
        ...customOptions,
      });
    } else if (shapeType === 'circle') {
      shape = Shape.create(Shape.Circle, {
        id: `circle-${Date.now()}`,
        x: canvasWidth / 2,
        y: canvasHeight / 2,
        radius: 75,
        fill: '#10b981',
        ...customOptions,
      });
    } else if (shapeType === 'star') {
      shape = Shape.create(Shape.Star, {
        id: `star-${Date.now()}`,
        x: canvasWidth / 2,
        y: canvasHeight / 2,
        points: 5,
        innerRadius: 35,
        outerRadius: 80,
        fill: '#f59e0b',
        ...customOptions,
      });
    } else if (shapeType === 'line') {
      shape = Shape.create(Shape.Line, {
        id: `line-${Date.now()}`,
        x: canvasWidth / 2 - 100,
        y: canvasHeight / 2,
        endX: 200,
        endY: 0,
        stroke: '#ef4444',
        strokeWidth: 4,
        ...customOptions,
      });
    }
    if (shape) {
      await canvasRef.current.add(shape);
    }
  };

  // File Upload Handler
  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      if (!canvasRef.current) return;
      const base64Src = event.target?.result;

      // Remove welcome text if still present
      try {
        await canvasRef.current.remove('welcome-text');
      } catch (err) {
        // Welcome text already deleted or not there
      }

      const imgElement = Image.create({
        id: `img-${Date.now()}`,
        type: 'image',
        src: base64Src,
        x: canvasWidth / 2 - 250,
        y: canvasHeight / 2 - 175,
        width: 500,
        height: 350,
      });
      await canvasRef.current.add(imgElement);
    };
    reader.readAsDataURL(file);
  };

  // Property Updater Helper
  const updateSelectedProperty = async (prop, value, track = true) => {
    if (!selectedId || !canvasRef.current) return;
    await canvasRef.current.update(selectedId, { [prop]: value }, { track });
  };

  // Layering controls
  const bringToFront = () => {
    if (selectedId && canvasRef.current) {
      canvasRef.current.layer.bringToFront(selectedId);
    }
  };

  const sendToBack = () => {
    if (selectedId && canvasRef.current) {
      canvasRef.current.layer.sendToBack(selectedId);
    }
  };

  const bringForward = () => {
    if (selectedId && canvasRef.current) {
      canvasRef.current.layer.bringForward(selectedId);
    }
  };

  const sendBackward = () => {
    if (selectedId && canvasRef.current) {
      canvasRef.current.layer.sendBackward(selectedId);
    }
  };

  // Delete active selection
  const deleteSelected = async () => {
    if (selectedId && canvasRef.current) {
      await canvasRef.current.remove(selectedId);
      setSelectedId(null);
      setSelectedElement(null);
    }
  };

  // Export / Save PNG
  const handleExport = async () => {
    if (!canvasRef.current) return;
    const blob = await canvasRef.current.export.render('png', {
      quality: 'hd',
      mode: 'viewport',
      antialias: true,
    });
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = `canvas-studio-${Date.now()}.png`;
    link.href = downloadUrl;
    link.click();
    URL.revokeObjectURL(downloadUrl);
  };

  // Camera Zoom utility
  const handleZoom = (direction) => {
    if (!canvasRef.current) return;
    let nextZoom = zoomLevel;
    if (direction === 'in') nextZoom += 0.1;
    else if (direction === 'out') nextZoom -= 0.1;
    else nextZoom = 1;
    canvasRef.current.camera.setZoom(Math.max(0.1, Math.min(5, nextZoom)));
  };

  return (
    <div className={styles.appContainer}>
      {/* Top Header */}
      <header className={styles.header}>
        <div className={styles.brand}>
          <span className={styles.icon}>🎨</span>
          <h1>CanvasKit Studio</h1>
        </div>

        {/* Undo / Redo & Save Actions */}
        <div className={styles.actions}>
          <button 
            className={`${styles.btn} ${!canUndo ? styles.btnDisabled : ''}`} 
            onClick={() => canUndo && canvasRef.current?.history.undo()}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
          >
            ↩ Undo
          </button>
          <button 
            className={`${styles.btn} ${!canRedo ? styles.btnDisabled : ''}`} 
            onClick={() => canRedo && canvasRef.current?.history.redo()}
            disabled={!canRedo}
            title="Redo (Ctrl+Y)"
          >
            ↪ Redo
          </button>
          <button 
            className={`${styles.btn} ${styles.btnDanger}`} 
            onClick={() => {
              if (window.confirm('Clear all layers?')) {
                canvasRef.current?.clear();
                setSelectedId(null);
                setSelectedElement(null);
              }
            }}
          >
            🧹 Clear
          </button>

          <span className={styles.divider}></span>

          <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={handleExport}>
            💾 Export HD Output
          </button>
        </div>
      </header>

      {/* Main Panel Layout */}
      <div className={styles.mainLayout}>
        {/* Left Toolbar */}
        <aside className={styles.sidebar}>
          <nav className={styles.tabs}>
            <button 
              className={`${styles.tabBtn} ${activeTab === 'media' ? styles.tabActive : ''}`}
              onClick={() => setActiveTab('media')}
            >
              🖼 Media
            </button>
            <button 
              className={`${styles.tabBtn} ${activeTab === 'text' ? styles.tabActive : ''}`}
              onClick={() => setActiveTab('text')}
            >
              📝 Text
            </button>
            <button 
              className={`${styles.tabBtn} ${activeTab === 'shapes' ? styles.tabActive : ''}`}
              onClick={() => setActiveTab('shapes')}
            >
              ⏹ Shapes
            </button>
            <button 
              className={`${styles.tabBtn} ${activeTab === 'settings' ? styles.tabActive : ''}`}
              onClick={() => setActiveTab('settings')}
            >
              ⚙ Setup
            </button>
          </nav>

          <div className={styles.tabContent}>
            {/* Media Tab */}
            {activeTab === 'media' && (
              <div className={styles.controlGroup}>
                <h3 className={styles.sectionTitle}>Add Photo</h3>
                <p className={styles.descText}>Upload an image to overlay and edit.</p>
                <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => fileInputRef.current?.click()}>
                  📥 Upload Local File
                </button>
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleImageUpload} 
                  accept="image/*" 
                  style={{ display: 'none' }} 
                />

                <h3 className={styles.sectionTitle} style={{ marginTop: '24px' }}>Demo Images</h3>
                <div className={styles.gridList}>
                  <button 
                    className={styles.imgPresetBtn}
                    onClick={async () => {
                      if (!canvasRef.current) return;
                      const img = Image.create({
                        id: `img-demo-1`,
                        type: 'image',
                        src: 'https://picsum.photos/id/10/800/600',
                        x: 150,
                        y: 100,
                        width: 500,
                        height: 350
                      });
                      await canvasRef.current.add(img);
                    }}
                  >
                    Preset: Beach
                  </button>
                  <button 
                    className={styles.imgPresetBtn}
                    onClick={async () => {
                      if (!canvasRef.current) return;
                      const img = Image.create({
                        id: `img-demo-2`,
                        type: 'image',
                        src: 'https://picsum.photos/id/29/800/600',
                        x: 150,
                        y: 100,
                        width: 500,
                        height: 350
                      });
                      await canvasRef.current.add(img);
                    }}
                  >
                    Preset: Mountains
                  </button>
                </div>
              </div>
            )}

            {/* Text Tab */}
            {activeTab === 'text' && (
              <div className={styles.controlGroup}>
                <h3 className={styles.sectionTitle}>Typography Overlays</h3>
                <button className={styles.btn} onClick={() => handleAddText('Heading Title', { fontSize: 48, fontWeight: '800' })}>
                  <strong>➕ Add Heading</strong>
                </button>
                <button className={styles.btn} onClick={() => handleAddText('Body overlay text', { fontSize: 24, fontWeight: '400' })}>
                  ➕ Add Body Text
                </button>

                <h3 className={styles.sectionTitle} style={{ marginTop: '24px' }}>Vector Text Effects</h3>
                <p className={styles.descText}>Create text overlays with complex mesh deformation effects.</p>
                <button 
                  className={styles.btn} 
                  onClick={() => handleAddText('Arching Title', { 
                    fontSize: 36, 
                    fill: '#f43f5e', 
                    effect: { type: 'Curved', intensity: 0.6 } 
                  })}
                >
                  🌈 Curved Effect Text
                </button>
                <button 
                  className={styles.btn} 
                  onClick={() => handleAddText('Valley Title', { 
                    fontSize: 36, 
                    fill: '#10b981', 
                    effect: { type: 'Valley', intensity: 0.5 } 
                  })}
                >
                  🌊 Valley Effect Text
                </button>
              </div>
            )}

            {/* Shapes Tab */}
            {activeTab === 'shapes' && (
              <div className={styles.controlGroup}>
                <h3 className={styles.sectionTitle}>Overlay Vector Shapes</h3>
                <div className={styles.gridList}>
                  <button className={styles.btn} onClick={() => handleAddShape('rect')}>
                    ⏹ Rectangle
                  </button>
                  <button className={styles.btn} onClick={() => handleAddShape('circle')}>
                    🟢 Circle
                  </button>
                  <button className={styles.btn} onClick={() => handleAddShape('star')}>
                    ⭐ Star
                  </button>
                  <button className={styles.btn} onClick={() => handleAddShape('line')}>
                    ➖ Line
                  </button>
                </div>
              </div>
            )}

            {/* Canvas Settings Tab */}
            {activeTab === 'settings' && (
              <div className={styles.controlGroup}>
                <h3 className={styles.sectionTitle}>Canvas Resolution</h3>
                <div className={styles.row}>
                  <div className={styles.inputCol}>
                    <label>Width</label>
                    <input 
                      type="number" 
                      value={canvasWidth} 
                      onChange={(e) => handleDimensionChange(parseInt(e.target.value) || 800, canvasHeight)} 
                    />
                  </div>
                  <div className={styles.inputCol}>
                    <label>Height</label>
                    <input 
                      type="number" 
                      value={canvasHeight} 
                      onChange={(e) => handleDimensionChange(canvasWidth, parseInt(e.target.value) || 600)} 
                    />
                  </div>
                </div>

                <div className={styles.inputCol} style={{ marginTop: '16px' }}>
                  <label>Background Color</label>
                  <div className={styles.colorPickerWrapper}>
                    <input 
                      type="color" 
                      value={canvasBg} 
                      onChange={(e) => setCanvasBg(e.target.value)} 
                    />
                    <span>{canvasBg}</span>
                  </div>
                </div>

                <h3 className={styles.sectionTitle} style={{ marginTop: '24px' }}>Snapping & Grid</h3>
                <div className={styles.checkboxLabel}>
                  <input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} id="cb-grid" />
                  <label htmlFor="cb-grid">Display Background Grid</label>
                </div>
                <div className={styles.checkboxLabel}>
                  <input type="checkbox" checked={snapGrid} onChange={(e) => setSnapGrid(e.target.checked)} id="cb-snap-grid" />
                  <label htmlFor="cb-snap-grid">Snap to Grid</label>
                </div>
                <div className={styles.checkboxLabel}>
                  <input type="checkbox" checked={snapObjects} onChange={(e) => setSnapObjects(e.target.checked)} id="cb-snap-obj" />
                  <label htmlFor="cb-snap-obj">Snap to Other Objects</label>
                </div>
                <div className={styles.checkboxLabel}>
                  <input type="checkbox" checked={snapEdges} onChange={(e) => setSnapEdges(e.target.checked)} id="cb-snap-edge" />
                  <label htmlFor="cb-snap-edge">Snap to Edges</label>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Center Viewport */}
        <main className={styles.viewport}>
          {/* Zoom & Camera Controls Overlay */}
          <div className={styles.zoomControl}>
            <button onClick={() => handleZoom('out')} title="Zoom Out">➖</button>
            <span>{Math.round(zoomLevel * 100)}%</span>
            <button onClick={() => handleZoom('in')} title="Zoom In">➕</button>
            <button onClick={() => handleZoom('reset')} title="Reset Zoom">🔄</button>
          </div>

          {/* Canvas Wrapper */}
          <div 
            id="canvas-container" 
            ref={containerRef} 
            className={styles.canvasContainer}
            style={{ width: canvasWidth, height: canvasHeight }}
          ></div>
        </main>

        {/* Right Sidebar: Properties & Layering */}
        <aside className={styles.propertiesSidebar}>
          {selectedElement ? (
            <div className={styles.controlGroup}>
              <div className={styles.sidebarHeader}>
                <h3 className={styles.sectionTitle}>Element Properties</h3>
                <button className={styles.deleteIconBtn} onClick={deleteSelected} title="Delete Layer">
                  🗑️
                </button>
              </div>

              <div className={styles.elementInfo}>
                <span className={styles.badge}>{selectedElement.type.toUpperCase()}</span>
                <span className={styles.idText}>ID: {selectedElement.id.slice(0, 10)}...</span>
              </div>

              <hr className={styles.hr} />

              {/* Shared Position Inputs (x, y) */}
              <div className={styles.row}>
                <div className={styles.inputCol}>
                  <label>X Position</label>
                  <input 
                    type="number" 
                    value={Math.round(selectedElement.x || 0)} 
                    onChange={(e) => updateSelectedProperty('x', parseFloat(e.target.value) || 0)}
                  />
                </div>
                <div className={styles.inputCol}>
                  <label>Y Position</label>
                  <input 
                    type="number" 
                    value={Math.round(selectedElement.y || 0)} 
                    onChange={(e) => updateSelectedProperty('y', parseFloat(e.target.value) || 0)}
                  />
                </div>
              </div>

              {/* Shared Scale and Rotation */}
              <div className={styles.row} style={{ marginTop: '12px' }}>
                <div className={styles.inputCol}>
                  <label>Rotation (°)</label>
                  <input 
                    type="number" 
                    value={Math.round(selectedElement.rotationDeg || 0)} 
                    onChange={(e) => updateSelectedProperty('rotationDeg', parseFloat(e.target.value) || 0)}
                  />
                </div>
                <div className={styles.inputCol}>
                  <label>Scale</label>
                  <input 
                    type="number" 
                    step="0.1"
                    value={selectedElement.scaleX || 1} 
                    onChange={(e) => {
                      const scale = parseFloat(e.target.value) || 1;
                      updateSelectedProperty('scaleX', scale);
                      updateSelectedProperty('scaleY', scale);
                    }}
                  />
                </div>
              </div>

              {/* Opacity Slider */}
              <div className={styles.inputCol} style={{ marginTop: '16px' }}>
                <label>Opacity ({Math.round((selectedElement.opacity ?? 1) * 100)}%)</label>
                <input 
                  type="range" 
                  min="0" 
                  max="100" 
                  value={(selectedElement.opacity ?? 1) * 100}
                  onChange={(e) => updateSelectedProperty('opacity', parseFloat(e.target.value) / 100, false)} 
                />
              </div>

              <hr className={styles.hr} />

              {/* IMAGE ELEMENT SPECIFIC PROPERTIES */}
              {selectedElement.type === 'image' && (
                <div className={styles.inputCol}>
                  <label>Filter Tint Color</label>
                  <div className={styles.colorPickerWrapper}>
                    <input 
                      type="color" 
                      value={selectedElement.tint || '#ffffff'} 
                      onChange={(e) => updateSelectedProperty('tint', e.target.value)} 
                    />
                    <span>{selectedElement.tint || '#ffffff'}</span>
                  </div>
                </div>
              )}

              {/* TEXT ELEMENT SPECIFIC PROPERTIES */}
              {selectedElement.type === 'text' && (
                <div className={styles.controlGroup} style={{ gap: '12px' }}>
                  <div className={styles.inputCol}>
                    <label>Text Content</label>
                    <input 
                      type="text" 
                      value={selectedElement.text || ''} 
                      onChange={(e) => updateSelectedProperty('text', e.target.value)} 
                    />
                  </div>

                  <div className={styles.inputCol}>
                    <label>Font Size ({selectedElement.fontSize || 36}px)</label>
                    <input 
                      type="range" 
                      min="8" 
                      max="140"
                      value={selectedElement.fontSize || 36}
                      onChange={(e) => updateSelectedProperty('fontSize', parseInt(e.target.value), false)}
                    />
                  </div>

                  <div className={styles.inputCol}>
                    <label>Font Family</label>
                    <select 
                      value={selectedElement.fontFamily || 'Inter'}
                      onChange={(e) => updateSelectedProperty('fontFamily', e.target.value)}
                    >
                      <option value="Inter">Inter</option>
                      <option value="Outfit">Outfit</option>
                      <option value="Arial">Arial</option>
                      <option value="Times New Roman">Times New Roman</option>
                      <option value="Courier New">Courier</option>
                    </select>
                  </div>

                  <div className={styles.inputCol}>
                    <label>Text Fill Color</label>
                    <div className={styles.colorPickerWrapper}>
                      <input 
                        type="color" 
                        value={selectedElement.fill || '#000000'} 
                        onChange={(e) => updateSelectedProperty('fill', e.target.value)} 
                      />
                      <span>{selectedElement.fill || '#000000'}</span>
                    </div>
                  </div>

                  <div className={styles.row}>
                    <div className={styles.inputCol}>
                      <label>Outline Color</label>
                      <input 
                        type="color" 
                        value={selectedElement.stroke || '#000000'} 
                        onChange={(e) => updateSelectedProperty('stroke', e.target.value)} 
                      />
                    </div>
                    <div className={styles.inputCol}>
                      <label>Outline Width</label>
                      <input 
                        type="number" 
                        value={selectedElement.strokeWidth || 0} 
                        onChange={(e) => updateSelectedProperty('strokeWidth', parseInt(e.target.value) || 0)} 
                      />
                    </div>
                  </div>

                  <div className={styles.inputCol}>
                    <label>Text Align</label>
                    <select 
                      value={selectedElement.align || 'left'} 
                      onChange={(e) => updateSelectedProperty('align', e.target.value)}
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                      <option value="justify">Justify</option>
                    </select>
                  </div>
                </div>
              )}

              {/* SHAPE ELEMENTS SPECIFIC PROPERTIES */}
              {selectedElement.type.startsWith('shape:') && (
                <div className={styles.controlGroup} style={{ gap: '12px' }}>
                  {selectedElement.fill !== undefined && (
                    <div className={styles.inputCol}>
                      <label>Fill Color</label>
                      <div className={styles.colorPickerWrapper}>
                        <input 
                          type="color" 
                          value={selectedElement.fill || '#000000'} 
                          onChange={(e) => updateSelectedProperty('fill', e.target.value)} 
                        />
                        <span>{selectedElement.fill || '#000000'}</span>
                      </div>
                    </div>
                  )}

                  {selectedElement.fillAlpha !== undefined && (
                    <div className={styles.inputCol}>
                      <label>Fill Alpha ({Math.round(selectedElement.fillAlpha * 100)}%)</label>
                      <input 
                        type="range" 
                        min="0" 
                        max="100" 
                        value={selectedElement.fillAlpha * 100}
                        onChange={(e) => updateSelectedProperty('fillAlpha', parseFloat(e.target.value) / 100, false)} 
                      />
                    </div>
                  )}

                  {selectedElement.stroke !== undefined && (
                    <div className={styles.row}>
                      <div className={styles.inputCol}>
                        <label>Stroke Color</label>
                        <input 
                          type="color" 
                          value={selectedElement.stroke || '#000000'} 
                          onChange={(e) => updateSelectedProperty('stroke', e.target.value)} 
                        />
                      </div>
                      <div className={styles.inputCol}>
                        <label>Stroke Width</label>
                        <input 
                          type="number" 
                          value={selectedElement.strokeWidth || 0} 
                          onChange={(e) => updateSelectedProperty('strokeWidth', parseInt(e.target.value) || 0)} 
                        />
                      </div>
                    </div>
                  )}

                  {selectedElement.borderRadius !== undefined && (
                    <div className={styles.inputCol}>
                      <label>Corner Radius ({selectedElement.borderRadius}px)</label>
                      <input 
                        type="range" 
                        min="0" 
                        max="100" 
                        value={selectedElement.borderRadius}
                        onChange={(e) => updateSelectedProperty('borderRadius', parseInt(e.target.value), false)} 
                      />
                    </div>
                  )}
                </div>
              )}

              <hr className={styles.hr} />

              {/* Z-Index Layer Stack Controls */}
              <div className={styles.controlGroup}>
                <label>Layer Ordering</label>
                <div className={styles.btnGroup}>
                  <button className={styles.btn} onClick={bringForward} title="Step Forward">
                    ⬆️ Forward
                  </button>
                  <button className={styles.btn} onClick={sendBackward} title="Step Backward">
                    ⬇️ Backward
                  </button>
                  <button className={styles.btn} onClick={bringToFront} title="Bring to Front">
                    ⏫ Front
                  </button>
                  <button className={styles.btn} onClick={sendToBack} title="Send to Back">
                    ⏬ Back
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className={styles.emptyProperties}>
              <span className={styles.emptyIcon}>🎛️</span>
              <p>Select an element on the canvas to inspect and edit its properties.</p>
              <hr className={styles.hr} style={{ width: '100%' }} />
              <div className={styles.quickTip}>
                <strong>💡 Quick Tip:</strong> Click directly on elements to resize, rotate, and drag. Use snapped lines to align elements cleanly.
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
