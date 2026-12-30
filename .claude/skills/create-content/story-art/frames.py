"""python3 frames.py <story.py> <folder> <frames>: runs a story's drawing script once per frame, one SVG per page and frame."""
import runpy, sys
import kit
script, kit.OUT, count = sys.argv[1], sys.argv[2], int(sys.argv[3])
for kit.FRAME in range(count):
    kit.T = kit.FRAME / count
    runpy.run_path(script)
