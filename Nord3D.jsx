import React, { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { createNordScene } from "./nordScene";

// Thin React wrapper around the imperative Three.js engine.
const Nord3D = forwardRef(function Nord3D(props, ref) {
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const handlersRef = useRef(props);
  handlersRef.current = props;

  useEffect(function () {
    const scene = createNordScene(canvasRef.current, {
      onSlotClick: function () { return handlersRef.current.onSlotClick && handlersRef.current.onSlotClick.apply(null, arguments); },
      onComponentClick: function () { return handlersRef.current.onComponentClick && handlersRef.current.onComponentClick.apply(null, arguments); },
      onPortClick: function () { return handlersRef.current.onPortClick && handlersRef.current.onPortClick.apply(null, arguments); },
      onWireClick: function () { return handlersRef.current.onWireClick && handlersRef.current.onWireClick.apply(null, arguments); },
    });
    sceneRef.current = scene;
    return function () {
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(function () {
    if (sceneRef.current && props.state) sceneRef.current.setState(props.state);
  }, [props.state]);

  useEffect(function () {
    if (sceneRef.current) sceneRef.current.setSelected(props.selectedComponent || null);
  }, [props.selectedComponent]);

  useEffect(function () {
    if (sceneRef.current) sceneRef.current.setPendingPort(props.pendingPort || null);
  }, [props.pendingPort]);

  useImperativeHandle(ref, function () {
    return {
      dropAt: function (x, y, id) { return sceneRef.current ? sceneRef.current.dropAt(x, y, id) : null; },
      setExploded: function (v) { if (sceneRef.current) sceneRef.current.setExploded(v); },
      resetView: function () { if (sceneRef.current) sceneRef.current.resetView(); },
    };
  }, []);

  return <canvas ref={canvasRef} className="nord-canvas" aria-label="NORD server 3D view" />;
});

export default Nord3D;
