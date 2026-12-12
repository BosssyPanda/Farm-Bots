"""Bossy's proportions, in meters.

Axes: Z up, Bossy faces -Y, Bossy's left is +X (Blender's .L side). Values are
for the left side; the right side mirrors them. Ellipsoids are
(center, radii) or (center, radii, euler_degrees).

Founder rulings, 2026-12-07: stylized real (real panda anatomy, fur and
markings); head about 33% of total height; eyes about 20% larger than life.
"""
HEIGHT = 1.20                 # soles to crown, ears and hard hat excluded
CHIN_Z = 0.80                 # head = crown - chin = 0.40 m = 33% of HEIGHT

# ------------------------------------------------------------------ head
CRANIUM = ((0.0, 0.015, 1.035), (0.180, 0.170, 0.165))
CHEEK = ((0.092, -0.040, 0.935), (0.112, 0.102, 0.092))
JAW = ((0.0, -0.080, 0.868), (0.098, 0.090, 0.062))
MUZZLE = ((0.0, -0.148, 0.918), (0.070, 0.068, 0.056))
NOSE = ((0.0, -0.212, 0.946), (0.029, 0.018, 0.018))
BROW = ((0.060, -0.122, 1.042), (0.048, 0.026, 0.022), (0.0, 0.0, -18.0))
EAR = ((0.142, 0.040, 1.160), (0.058, 0.026, 0.055), (0.0, 18.0, 22.0))
EAR_CUP = (0.020, (0.040, 0.016, 0.038))   # offset along the ear's front normal, radii

K_CHEEK, K_JAW, K_MUZZLE, K_BROW, K_NOSE, K_EAR = 0.065, 0.050, 0.045, 0.030, 0.014, 0.024

# eyes: separate spheres, placed on the head surface by ray casting
EYE_X, EYE_Z = 0.069, 0.993
EYE_FORWARD = (0.21, -0.97, 0.07)
EYE_RADIUS = 0.0165           # 3.3 cm eyeball
EYE_OUT = 0.006               # eyeball front sits 6 mm in front of the face surface
SOCKET_CLEAR = 0.0015
LID_GAP = 0.0022              # lid shell radius = EYE_RADIUS + LID_GAP

# marking ellipsoid for the eye patch (long axis down and outward)
PATCH = ((0.088, -0.130, 0.975), (0.061, 0.060, 0.042), (0.0, 32.0, 0.0))

# mouth: front-view (x, z) points of the left half of the lip line, center first
MOUTH_LINE = ((0.0, 0.887), (0.017, 0.885), (0.031, 0.884), (0.043, 0.886), (0.050, 0.889))
PHILTRUM = ((0.0, 0.930), (0.0, 0.888))
MOUTH_LINE_WIDTH = 0.0036          # wider than the 5 mm mesh spacing, or it aliases

# ----------------------------------------------------------------- torso
BELLY = ((0.0, -0.025, 0.555), (0.245, 0.225, 0.215))
CHEST = ((0.0, 0.000, 0.722), (0.212, 0.180, 0.140))
RUMP = ((0.0, 0.035, 0.440), (0.215, 0.195, 0.135))
SHOULDER = ((0.182, 0.000, 0.742), 0.092)
NECK = ((0.0, 0.000, 0.760), (0.0, 0.010, 0.930), 0.128)

K_TORSO, K_SHOULDER_BALL, K_NECK, K_HEAD = 0.080, 0.060, 0.080, 0.060

# ------------------------------------------------------------- arm (left)
SHOULDER_JOINT = (0.200, 0.000, 0.750)
ELBOW = (0.342, -0.025, 0.600)
WRIST = (0.410, -0.055, 0.478)
PAW = ((0.428, -0.070, 0.436), (0.066, 0.070, 0.062))
UPPER_ARM_R = (0.096, 0.082)
FOREARM_R = (0.082, 0.070)
K_ARM = 0.060                 # shoulder fillet, fading out 0.08-0.20 m from the joint

# ------------------------------------------------------------- leg (left)
HIP = (0.125, 0.010, 0.400)
KNEE = (0.130, -0.020, 0.205)
ANKLE = (0.132, 0.000, 0.078)
FOOT = ((0.136, -0.055, 0.050), (0.080, 0.125, 0.052), (0.0, 0.0, 8.0))
THIGH_R = (0.115, 0.090)
SHIN_R = (0.090, 0.070)
K_LEG = 0.060

TAIL = ((0.0, 0.215, 0.425), (0.055, 0.045, 0.060))
K_TAIL = 0.030

# ------------------------------------------------------------- markings
BAND_Z_FRONT, BAND_Z_BACK = 0.640, 0.690   # lower edge of the black shoulder band
